#!/usr/bin/env python3
"""myStream upstream sync engine.

This tool keeps every vendored component in this monorepo in sync with its
upstream repo on git.unom.io. It merges each upstream snapshot into the
monorepo with the git subtree strategy. The subtree merge keeps every feature
commit that sits on top of vendored code, so our changes survive each update.

Commands:
  adopt     Vendor a component for the first time. Fetch upstream, merge the
            snapshot under its directory, and record the upstream SHA.
  sync      Merge new upstream commits for every component that moved.
  status    Print each component's recorded SHA and the pending upstream SHA.

Options:
  --only DIR   Limit the run to one component directory.
  --dry-run    Report what sync would do. Change nothing.

Merge results:
  Clean merge    The snapshot lands on the current branch. The manifest SHA
                 moves with the merge commit.
  Conflicts      The merge commit with conflict markers goes to the branch
                 sync/<dir>-<sha>. A pull request requests a manual
                 resolution. Most conflicts mean upstream rewrote code we
                 changed, so the usual resolution is: keep upstream's code,
                 drop ours.
  Feature match  When upstream touches files that a feature owns, the tool
                 opens a pull request that reverts our feature commits, so we
                 can test upstream's implementation and drop ours.
"""
from __future__ import annotations

import argparse
import datetime
import fnmatch
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GITEA = "https://git.unom.io"
ORG = "unom"
MANIFEST = os.path.join(ROOT, "tools", "manifest.json")
FEATURES = os.path.join(ROOT, "tools", "features.json")
GH = os.environ.get("GH", "gh")


def run(args: list[str], check: bool = True) -> subprocess.CompletedProcess:
    """Run a git or gh command. Return the result. Print output on failure."""
    result = subprocess.run(args, cwd=ROOT, capture_output=True, text=True)
    if check and result.returncode != 0:
        print(f"command failed: {' '.join(args)}")
        print(result.stdout, end="")
        print(result.stderr, end="")
        sys.exit(1)
    return result


def out(args: list[str]) -> str:
    return run(args).stdout.strip()


def api(path: str) -> dict | list:
    """Call the Gitea REST API and return the parsed JSON."""
    url = f"{GITEA}/api/v1{path}"
    with urllib.request.urlopen(url, timeout=60) as response:
        return json.load(response)


def load_manifest() -> dict:
    with open(MANIFEST, encoding="utf-8") as handle:
        return json.load(handle)


def save_manifest(data: dict) -> None:
    with open(MANIFEST, "w", encoding="utf-8") as handle:
        json.dump(data, handle, indent=2, sort_keys=False)
        handle.write("\n")


def load_features() -> list[dict]:
    with open(FEATURES, encoding="utf-8") as handle:
        return json.load(handle)["features"]


def branch_sha(repo: str, branch: str) -> str | None:
    """Return the head commit SHA of a branch, or None when it is missing."""
    import urllib.error
    try:
        return api(f"/repos/{ORG}/{repo}/branches/{branch}")["commit"]["id"]
    except urllib.error.HTTPError:
        return None


def latest_release_tag(repo: str) -> str | None:
    """Return the newest release tag on the upstream repo, or None."""
    releases = api(f"/repos/{ORG}/{repo}/releases?limit=1")
    return releases[0]["tag_name"] if releases else None


def component_of(manifest: dict, directory: str) -> dict | None:
    for component in manifest["components"]:
        if component["dir"] == directory:
            return component
    return None


def fetch_upstream(repo: str, branch: str) -> str:
    """Fetch the upstream branch head into this repository's object store."""
    run(["git", "fetch", f"{GITEA}/{ORG}/{repo}.git", branch])
    return out(["git", "rev-parse", "FETCH_HEAD"])


def merge_snapshot(component: dict, base: str, sha: str, initial: bool) -> bool:
    """Stage one upstream snapshot change under the component directory.

    Initial adoption reads the whole upstream tree under the prefix with
    read-tree. Later syncs apply the base-to-new upstream diff with a
    three-way merge. The three-way merge uses the blob data of the base
    snapshot, so upstream changes merge around our feature changes.

    Return True on a clean apply. On conflict, leave the conflict in the
    index and the worktree.
    """
    if initial:
        result = run(["git", "read-tree", f"--prefix={component['dir']}/",
                      "-u", f"{sha}^{{tree}}"], check=False)
    else:
        diff = run(["git", "diff", "--binary", base, sha]).stdout
        with tempfile.NamedTemporaryFile("w", suffix=".patch",
                                         delete=False) as handle:
            handle.write(diff)
            patch = handle.name
        try:
            result = run(["git", "apply", "--3way",
                          f"--directory={component['dir']}", patch], check=False)
        finally:
            os.unlink(patch)
    if result.returncode != 0:
        print(result.stdout, end="")
        print(result.stderr, end="")
        return False
    return True


def commit_merge(component: dict, sha: str, prefix: str) -> None:
    short = sha[:8]
    run([
        "git", "commit", "--no-verify",
        "-m", f"{prefix}({component['dir']}): merge {ORG}/{component['repo']}@{short}",
    ])


def upstream_log(old: str, new: str, directory: str | None = None) -> str:
    """Return a short upstream commit list between two snapshots."""
    args = ["git", "log", "--format=- %h %s", f"{old}..{new}"]
    if directory:
        args += ["--", directory]
    result = run(args)
    return result.stdout.strip() or "- (no commit list available)"


def open_conflict_pr(component: dict, old: str, new: str, files: str) -> None:
    """Push the conflicted merge to a branch and open a pull request."""
    slug = component["dir"].replace("/", "-")
    short = new[:8]
    branch = f"sync/{slug}-{short}"
    run(["git", "push", "origin", f"HEAD:refs/heads/{branch}"])
    title = f"sync({component['dir']}): upstream merge needs a manual resolution"
    body = (
        f"Upstream `{ORG}/{component['repo']}` moved from `{old[:8]}` to `{new[:8]}`. "
        f"The subtree merge conflicts with our changes.\n\n"
        "The usual resolution: keep upstream's code and drop ours. Upstream "
        "often rewrites code we changed, which means upstream may ship the "
        "same feature now.\n\n"
        f"Upstream commits:\n{upstream_log(old, new, component['dir'])}\n\n"
        "Conflicted files:\n```\n" + files + "\n```\n\n"
        "How to resolve: check out this branch, edit the files, remove the "
        "conflict markers, commit, and merge this pull request into `main`."
    )
    run([GH, "pr", "create", "--base", "main", "--head", branch,
         "--title", title, "--body", body])


def feature_commits(feature_id: str) -> list[str]:
    """Return the SHAs of our commits that carry this feature's trailer."""
    result = run([
        "git", "log", "--format=%H", f"--grep=MyStream-Feature: {feature_id}$",
    ])
    return result.stdout.split()


def files_match(paths: list[str], patterns: list[str]) -> list[str]:
    """Return the changed paths that match at least one feature glob."""
    matched = []
    for path in paths:
        for pattern in patterns:
            if fnmatch.fnmatch(path, pattern):
                matched.append(path)
                break
    return matched


def open_feature_review(feature: dict, component: dict, old: str, new: str,
                        paths: list[str]) -> None:
    """Open a pull request that reverts one feature for upstream comparison.

    Upstream touched files this feature owns. The review branch reverts our
    feature commits, so we can test upstream's implementation in its place.
    Merge that pull request to replace our code with upstream's code.
    """
    feature_id = feature["id"]
    commits = feature_commits(feature_id)
    if not commits:
        return
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d-%H%M")
    branch = f"mystream-review/{feature_id}-{stamp}"
    run(["git", "checkout", "-b", branch])
    revert = run(["git", "revert", "--no-commit", *commits], check=False)
    if revert.returncode != 0:
        run(["git", "revert", "--abort"], check=False)
        run(["git", "checkout", "main"])
        run([GH, "issue", "create",
             "--title", f"review({feature_id}): upstream touched this feature",
             "--body", (
                 f"Upstream `{ORG}/{component['repo']}` moved from "
                 f"`{old[:8]}` to `{new[:8]}`. Upstream commits now touch files "
                 "owned by this feature:\n"
                 "```\n" + "\n".join(paths) + "\n```\n\n"
                 f"Upstream commits:\n{upstream_log(old, new, component['dir'])}\n\n"
                 f"The automatic revert of `{feature_id}` conflicts. Compare "
                 "the upstream commits by hand, then drop our feature commits "
                 "if upstream ships the same feature."
             )])
        return
    run(["git", "commit", "--no-verify", "-m",
         f"review({feature_id}): revert our code for upstream comparison"])
    run(["git", "push", "origin", f"HEAD:refs/heads/{branch}"])
    run(["git", "checkout", "main"])
    title = f"review({feature_id}): replace our code with upstream's code?"
    body = (
        f"Upstream `{ORG}/{component['repo']}` moved from `{old[:8]}` to "
        f"`{new[:8]}`. Upstream commits touch files this feature owns:\n"
        "```\n" + "\n".join(paths) + "\n```\n\n"
        f"Upstream commits:\n{upstream_log(old, new, component['dir'])}\n\n"
        f"This branch reverts the `{feature_id}` feature commits. Test upstream's "
        "implementation against this branch. Merge this pull request to replace "
        "our code with upstream's code. Close this pull request to keep our code."
    )
    run([GH, "pr", "create", "--base", "main", "--head", branch,
         "--title", title, "--body", body])


def check_feature_overlap(component: dict, old: str, new: str) -> None:
    """Open review pull requests for features upstream now touches."""
    if old == new:
        return
    result = run(["git", "diff", "--name-only", f"{old}..{new}",
                  "--", component["dir"]])
    paths = result.stdout.split()
    if not paths:
        return
    for feature in load_features():
        matched = files_match(paths, feature.get("files", []))
        if matched:
            print(f"  feature match: {feature['id']} -> {len(matched)} files")
            open_feature_review(feature, component, old, new, matched)


def sync_component(component: dict, new_sha: str, dry_run: bool) -> bool:
    """Sync one component to a new upstream snapshot. Return True on change."""
    old = component["sha"]
    print(f"sync {component['dir']}: {old[:8]} -> {new_sha[:8]}")
    if dry_run:
        return True
    fetch_upstream(component["repo"], component["branch"])
    if not merge_snapshot(component, old, new_sha, initial=False):
        conflicted = run(["git", "diff", "--name-only", "--diff-filter=U"]).stdout
        commit_merge(component, new_sha, prefix="sync")
        print(f"  conflict in:\n{conflicted}", end="")
        print(f"  {new_sha[:8]}")
        open_conflict_pr(component, old, new_sha, conflicted)
        run(["git", "reset", "--hard", old])
        return False
    component["sha"] = new_sha
    save_manifest(current_manifest)
    run(["git", "add", "tools/manifest.json"])
    commit_merge(component, new_sha, prefix="sync")
    print("  merged clean")
    check_feature_overlap(component, old, new_sha)
    return True


def adopt_component(component: dict, dry_run: bool) -> bool:
    """Vendor one component for the first time. Return True on change."""
    if component.get("sha"):
        print(f"already vendored: {component['dir']} ({component['sha'][:8]})")
        return False
    branch = component.get("branch") or api(
        f"/repos/{ORG}/{component['repo']}")["default_branch"]
    component["branch"] = branch
    sha = branch_sha(component["repo"], branch)
    if sha is None:
        component["empty"] = True
        print(f"adopt {component['dir']}: upstream repo is empty, skipping")
        return False
    component.pop("empty", None)
    print(f"adopt {component['dir']}: {ORG}/{component['repo']}@{sha[:8]} ({branch})")
    if dry_run:
        return True
    fetch_upstream(component["repo"], branch)
    if not merge_snapshot(component, sha, sha, initial=True):
        print("  adopt read-tree failed")
        return False
    component["sha"] = sha
    save_manifest(current_manifest)
    run(["git", "add", "tools/manifest.json"])
    commit_merge(component, sha, prefix="vendor")
    return True


def ensure_root_commit() -> None:
    """Create the monorepo root commit when the branch is still unborn.

    git merge refuses to run without a HEAD commit, so adoption needs the
    root commit first. The root commit holds the tooling and the manifest
    before any upstream tree arrives.
    """
    if run(["git", "rev-parse", "-q", "--verify", "HEAD"], check=False).returncode == 0:
        return
    run(["git", "add", "-A"])
    run(["git", "commit", "--no-verify", "-m", "start the myStream monorepo"])
    print("root commit created")


def do_export(outdir: str) -> None:
    """Export our changes per component as patch files against upstream.

    For every component the patch is the diff between the pinned upstream
    snapshot's tree and the vendored directory at HEAD. That diff holds only
    our changes, wherever the feature commits sit in the history relative to
    the sync commits. Anyone can take the upstream repo at the snapshot named
    in the .meta.txt sidecar, apply the patch, and get our features.
    """
    manifest = load_manifest()
    os.makedirs(outdir, exist_ok=True)
    written = 0
    for component in manifest["components"]:
        if component.get("empty") or not component.get("sha"):
            continue
        directory = component["dir"]
        slug = directory.replace("/", "-")
        # The pinned upstream snapshot's tree must be in this object store: the sync commits
        # carry the SHIFTED tree only, so the root-layout tree comes from a fresh fetch.
        run(["git", "fetch", f"{GITEA}/{ORG}/{component['repo']}.git",
             component["branch"]], check=False)
        result = run(["git", "diff", "--binary", f"{component['sha']}^{{tree}}",
                      f"HEAD:{directory}"], check=False)
        if result.returncode != 0:
            print(f"skipped {directory}: snapshot {component['sha'][:8]} not resolvable")
            continue
        diff = result.stdout
        if not diff.strip():
            continue
        path = os.path.join(outdir, f"{slug}.patch")
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(diff)
        meta = (
            f"upstream repo: {GITEA}/{ORG}/{component['repo']}.git\n"
            f"upstream branch: {component['branch']}\n"
            f"base snapshot: {component['sha']}\n"
            "apply with: git apply --3way <this file>\n"
        )
        with open(f"{path}.meta.txt", "w", encoding="utf-8") as handle:
            handle.write(meta)
        written += 1
        print(f"exported {path} ({len(diff.splitlines())} lines)")
    print(f"exported {written} patch files to {outdir}")


def push_and_release(manifest: dict, changed: list[str], dry_run: bool) -> None:
    """Push main, then create a release when upstream published a new tag."""
    if dry_run:
        return
    run(["git", "push", "origin", "main"])
    for component in manifest["components"]:
        if not component.get("releases"):
            continue
        tag = latest_release_tag(component["repo"])
        if not tag or tag == component.get("tag"):
            continue
        component["tag"] = tag
        save_manifest(manifest)
        run(["git", "add", "tools/manifest.json"])
        run(["git", "commit", "--no-verify", "-m",
             f"release({component['dir']}): track upstream {tag}"])
        run(["git", "push", "origin", "main"])
        run([GH, "release", "create", f"mystream-{tag}",
             "--target", "main",
             "--title", f"myStream {tag}",
             "--notes", (
                 f"myStream build of upstream `{component['repo']}` release `{tag}`.\n\n"
                 "The build workflows attach the IPA and macOS app to this "
                 "release after they finish. The patches artifact holds our "
                 "feature patches against the upstream snapshot."
             )])
        print(f"release: mystream-{tag} created")
        patchdir = "/tmp/mystream-patches"
        do_export(patchdir)
        patches = sorted(os.listdir(patchdir))
        if patches:
            archive = "/tmp/mystream-patches.tar.gz"
            run(["tar", "-czf", archive, "-C", patchdir, *patches])
            run([GH, "release", "upload", f"mystream-{tag}", archive])
            print(f"release: attached {len(patches)} patch files")
        else:
            print("release: no patches to attach yet")
    if any(directory == "punktfunk" for directory in changed):
        run([GH, "workflow", "run", "build-ios.yml"])
        run([GH, "workflow", "run", "build-macos.yml"])
        print("builds: dispatched build-ios.yml and build-macos.yml")


def do_sync(only: str | None, dry_run: bool) -> None:
    global current_manifest
    manifest = load_manifest()
    current_manifest = manifest
    changed = []
    for component in manifest["components"]:
        if only and component["dir"] != only:
            continue
        branch = component.get("branch") or api(
            f"/repos/{ORG}/{component['repo']}")["default_branch"]
        component["branch"] = branch
        if component.get("empty") or not component.get("sha"):
            # First content in a previously empty upstream repo vendors here.
            if adopt_component(component, dry_run):
                changed.append(component["dir"])
            continue
        new_sha = branch_sha(component["repo"], branch)
        if new_sha is None:
            print(f"upstream branch missing: {component['dir']}")
            continue
        if new_sha == component.get("sha"):
            print(f"up to date: {component['dir']} ({new_sha[:8]})")
            continue
        if sync_component(component, new_sha, dry_run):
            changed.append(component["dir"])
    push_and_release(manifest, changed, dry_run)
    print("done" if not changed else f"done: {', '.join(changed) or 'nothing'}")


def do_status(only: str | None) -> None:
    manifest = load_manifest()
    for component in manifest["components"]:
        if only and component["dir"] != only:
            continue
        if component.get("empty") or not component.get("sha"):
            print(f"{component['dir']:28s} (upstream empty)")
            continue
        branch = component.get("branch") or api(
            f"/repos/{ORG}/{component['repo']}")["default_branch"]
        remote = branch_sha(component["repo"], branch)
        if remote is None:
            print(f"{component['dir']:28s} (upstream branch missing)")
            continue
        state = "pending" if remote != component.get("sha") else "current"
        print(f"{component['dir']:28s} {component.get('sha', '?')[:8]:9s} "
              f"upstream {remote[:8]} {state}")


def main() -> None:
    parser = argparse.ArgumentParser(description="myStream upstream sync engine")
    parser.add_argument("command",
                        choices=["adopt", "sync", "status", "export-patches"])
    parser.add_argument("--only", help="limit the run to one component directory")
    parser.add_argument("--out", default="patches", dest="out",
                        help="output directory for export-patches")
    parser.add_argument("--dry-run", action="store_true", dest="dry_run",
                        help="report what would change, change nothing")
    args = parser.parse_args()
    if args.command == "status":
        do_status(args.only)
    elif args.command == "export-patches":
        do_export(args.out)
    elif args.command == "adopt":
        manifest = load_manifest()
        global current_manifest
        current_manifest = manifest
        if not args.dry_run:
            ensure_root_commit()
        for component in manifest["components"]:
            if args.only and component["dir"] != args.only:
                continue
            adopt_component(component, args.dry_run)
        if not args.dry_run:
            run(["git", "push", "origin", "main"])
        print("adopt done")
    else:
        do_sync(args.only, args.dry_run)


current_manifest: dict = {}

if __name__ == "__main__":
    main()
