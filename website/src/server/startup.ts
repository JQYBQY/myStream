import { definePlugin } from "nitro";
import { logStartup } from "./contact";

export default definePlugin(() => {
	logStartup();
});
