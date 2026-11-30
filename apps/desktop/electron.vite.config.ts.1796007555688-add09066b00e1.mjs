import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { glob, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";
// src/shared/pdf-assets.ts
const PDF_ASSETS = "pdfjs";
const require = createRequire("file:///Users/vincae/.t3/worktrees/Starlight/t3-8ed26198-51c9f57f07ce9586/apps/desktop/electron.vite.config.ts");
const root = import.meta.dirname;
const renderer = resolve(root, "src/renderer");
const git = (args) => execSync(`git ${args}`, {
	cwd: root,
	encoding: "utf8"
}).trim();
const escapeHtml = (text) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
const devInstanceLabel = () => ({
	name: "starlight:dev-instance-label",
	apply: "serve",
	transformIndexHtml: () => {
		const branch = git("rev-parse --abbrev-ref HEAD");
		return [{
			tag: "div",
			attrs: { style: "position:fixed;right:8px;bottom:6px;z-index:2147483647;pointer-events:none;padding:2px 6px;border-radius:999px;font:500 11px/16px system-ui;color:rgb(128 128 128/0.9);background:rgb(128 128 128/0.15)" },
			children: escapeHtml(branch === "HEAD" ? git("rev-parse --short HEAD") : branch),
			injectTo: "body"
		}];
	}
});
const PDF_ASSET_FILES = [
	"{cmaps,iccs,standard_fonts}/*",
	"wasm/!(quickjs*)",
	"web/images/annotation-*"
];
const pdfAssets = () => {
	const viewer = createRequire(require.resolve("@starlight/pdf-viewer"));
	const pdfjs = dirname(viewer.resolve("pdfjs-dist/package.json"));
	const route = `/${PDF_ASSETS}/`;
	return {
		name: "starlight:pdf-assets",
		configureServer: ({ middlewares }) => {
			middlewares.use((request, _response, next) => {
				if (request.url?.startsWith(route)) request.url = `/@fs${pdfjs}/${request.url.slice(route.length)}`;
				next();
			});
		},
		async generateBundle() {
			for await (const file of glob(PDF_ASSET_FILES, { cwd: pdfjs })) {
				const source = await readFile(join(pdfjs, file));
				this.emitFile({
					type: "asset",
					fileName: `${PDF_ASSETS}/${file}`,
					source
				});
			}
		}
	};
};
var electron_vite_config_default = defineConfig({
	main: { build: { rolldownOptions: { input: {
		index: resolve(root, "src/main/index.ts"),
		host: require.resolve("@starlight/host/main"),
		"pdf-measurer-process": resolve(root, "src/main/pdf-measurer-process.ts")
	} } } },
	preload: { build: {
		externalizeDeps: false,
		rolldownOptions: {
			input: { index: resolve(root, "src/preload/index.ts") },
			output: {
				format: "cjs",
				entryFileNames: "[name].cjs"
			}
		}
	} },
	renderer: {
		root: renderer,
		server: { host: "127.0.0.1" },
		optimizeDeps: { include: ["@starlight/ui > @base-ui/react"] },
		build: { rolldownOptions: { input: resolve(renderer, "index.html") } },
		plugins: [
			tanstackRouter({
				target: "react",
				autoCodeSplitting: true,
				codeSplittingOptions: { defaultBehavior: [["component"]] },
				routesDirectory: resolve(renderer, "routes"),
				generatedRouteTree: resolve(renderer, "routeTree.gen.ts")
			}),
			react({ compiler: true }),
			tailwindcss(),
			pdfAssets(),
			devInstanceLabel()
		]
	}
});
export { electron_vite_config_default as default };

//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiZWxlY3Ryb24udml0ZS5jb25maWcuanMiLCJuYW1lcyI6W10sInNvdXJjZXMiOlsiL1VzZXJzL3ZpbmNhZS8udDMvd29ya3RyZWVzL1N0YXJsaWdodC90My04ZWQyNjE5OC01MWM5ZjU3ZjA3Y2U5NTg2L2FwcHMvZGVza3RvcC9zcmMvc2hhcmVkL3BkZi1hc3NldHMudHMiLCIvVXNlcnMvdmluY2FlLy50My93b3JrdHJlZXMvU3RhcmxpZ2h0L3QzLThlZDI2MTk4LTUxYzlmNTdmMDdjZTk1ODYvYXBwcy9kZXNrdG9wL2VsZWN0cm9uLnZpdGUuY29uZmlnLnRzIl0sInNvdXJjZXNDb250ZW50IjpbImV4cG9ydCBjb25zdCBQREZfQVNTRVRTID0gXCJwZGZqc1wiO1xuIiwiaW1wb3J0IHsgZXhlY1N5bmMgfSBmcm9tIFwibm9kZTpjaGlsZF9wcm9jZXNzXCI7XG5pbXBvcnQgeyBnbG9iLCByZWFkRmlsZSB9IGZyb20gXCJub2RlOmZzL3Byb21pc2VzXCI7XG5pbXBvcnQgeyBjcmVhdGVSZXF1aXJlIH0gZnJvbSBcIm5vZGU6bW9kdWxlXCI7XG5pbXBvcnQgeyBkaXJuYW1lLCBqb2luLCByZXNvbHZlIH0gZnJvbSBcIm5vZGU6cGF0aFwiO1xuaW1wb3J0IHRhaWx3aW5kY3NzIGZyb20gXCJAdGFpbHdpbmRjc3Mvdml0ZVwiO1xuaW1wb3J0IHsgdGFuc3RhY2tSb3V0ZXIgfSBmcm9tIFwiQHRhbnN0YWNrL3JvdXRlci1wbHVnaW4vdml0ZVwiO1xuaW1wb3J0IHJlYWN0IGZyb20gXCJAdml0ZWpzL3BsdWdpbi1yZWFjdFwiO1xuaW1wb3J0IHsgZGVmaW5lQ29uZmlnIH0gZnJvbSBcImVsZWN0cm9uLXZpdGVcIjtcbmltcG9ydCB0eXBlIHsgUGx1Z2luIH0gZnJvbSBcInZpdGVcIjtcbmltcG9ydCB7IFBERl9BU1NFVFMgfSBmcm9tIFwiLi9zcmMvc2hhcmVkL3BkZi1hc3NldHMudHNcIjtcblxuY29uc3QgcmVxdWlyZSA9IGNyZWF0ZVJlcXVpcmUoaW1wb3J0Lm1ldGEudXJsKTtcbmNvbnN0IHJvb3QgPSBpbXBvcnQubWV0YS5kaXJuYW1lO1xuY29uc3QgcmVuZGVyZXIgPSByZXNvbHZlKHJvb3QsIFwic3JjL3JlbmRlcmVyXCIpO1xuXG5jb25zdCBnaXQgPSAoYXJnczogc3RyaW5nKSA9PiBleGVjU3luYyhgZ2l0ICR7YXJnc31gLCB7IGN3ZDogcm9vdCwgZW5jb2Rpbmc6IFwidXRmOFwiIH0pLnRyaW0oKTtcblxuY29uc3QgZXNjYXBlSHRtbCA9ICh0ZXh0OiBzdHJpbmcpID0+IHRleHQucmVwbGFjZSgvWyY8PlwiXS9nLCAoY2hhcikgPT4gYCYjJHtjaGFyLmNoYXJDb2RlQXQoMCl9O2ApO1xuXG5jb25zdCBkZXZJbnN0YW5jZUxhYmVsID0gKCk6IFBsdWdpbiA9PiAoe1xuICBuYW1lOiBcInN0YXJsaWdodDpkZXYtaW5zdGFuY2UtbGFiZWxcIixcbiAgYXBwbHk6IFwic2VydmVcIixcbiAgdHJhbnNmb3JtSW5kZXhIdG1sOiAoKSA9PiB7XG4gICAgY29uc3QgYnJhbmNoID0gZ2l0KFwicmV2LXBhcnNlIC0tYWJicmV2LXJlZiBIRUFEXCIpO1xuICAgIHJldHVybiBbXG4gICAgICB7XG4gICAgICAgIHRhZzogXCJkaXZcIixcbiAgICAgICAgYXR0cnM6IHtcbiAgICAgICAgICBzdHlsZTpcbiAgICAgICAgICAgIFwicG9zaXRpb246Zml4ZWQ7cmlnaHQ6OHB4O2JvdHRvbTo2cHg7ei1pbmRleDoyMTQ3NDgzNjQ3O3BvaW50ZXItZXZlbnRzOm5vbmU7cGFkZGluZzoycHggNnB4O2JvcmRlci1yYWRpdXM6OTk5cHg7Zm9udDo1MDAgMTFweC8xNnB4IHN5c3RlbS11aTtjb2xvcjpyZ2IoMTI4IDEyOCAxMjgvMC45KTtiYWNrZ3JvdW5kOnJnYigxMjggMTI4IDEyOC8wLjE1KVwiLFxuICAgICAgICB9LFxuICAgICAgICBjaGlsZHJlbjogZXNjYXBlSHRtbChicmFuY2ggPT09IFwiSEVBRFwiID8gZ2l0KFwicmV2LXBhcnNlIC0tc2hvcnQgSEVBRFwiKSA6IGJyYW5jaCksXG4gICAgICAgIGluamVjdFRvOiBcImJvZHlcIixcbiAgICAgIH0sXG4gICAgXTtcbiAgfSxcbn0pO1xuXG5jb25zdCBQREZfQVNTRVRfRklMRVMgPSBbXCJ7Y21hcHMsaWNjcyxzdGFuZGFyZF9mb250c30vKlwiLCBcIndhc20vIShxdWlja2pzKilcIiwgXCJ3ZWIvaW1hZ2VzL2Fubm90YXRpb24tKlwiXTtcblxuY29uc3QgcGRmQXNzZXRzID0gKCk6IFBsdWdpbiA9PiB7XG4gIGNvbnN0IHZpZXdlciA9IGNyZWF0ZVJlcXVpcmUocmVxdWlyZS5yZXNvbHZlKFwiQHN0YXJsaWdodC9wZGYtdmlld2VyXCIpKTtcbiAgY29uc3QgcGRmanMgPSBkaXJuYW1lKHZpZXdlci5yZXNvbHZlKFwicGRmanMtZGlzdC9wYWNrYWdlLmpzb25cIikpO1xuICBjb25zdCByb3V0ZSA9IGAvJHtQREZfQVNTRVRTfS9gO1xuICByZXR1cm4ge1xuICAgIG5hbWU6IFwic3RhcmxpZ2h0OnBkZi1hc3NldHNcIixcbiAgICBjb25maWd1cmVTZXJ2ZXI6ICh7IG1pZGRsZXdhcmVzIH0pID0+IHtcbiAgICAgIG1pZGRsZXdhcmVzLnVzZSgocmVxdWVzdCwgX3Jlc3BvbnNlLCBuZXh0KSA9PiB7XG4gICAgICAgIGlmIChyZXF1ZXN0LnVybD8uc3RhcnRzV2l0aChyb3V0ZSkpIHJlcXVlc3QudXJsID0gYC9AZnMke3BkZmpzfS8ke3JlcXVlc3QudXJsLnNsaWNlKHJvdXRlLmxlbmd0aCl9YDtcbiAgICAgICAgbmV4dCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBhc3luYyBnZW5lcmF0ZUJ1bmRsZSgpIHtcbiAgICAgIGZvciBhd2FpdCAoY29uc3QgZmlsZSBvZiBnbG9iKFBERl9BU1NFVF9GSUxFUywgeyBjd2Q6IHBkZmpzIH0pKSB7XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGF3YWl0IHJlYWRGaWxlKGpvaW4ocGRmanMsIGZpbGUpKTtcbiAgICAgICAgdGhpcy5lbWl0RmlsZSh7IHR5cGU6IFwiYXNzZXRcIiwgZmlsZU5hbWU6IGAke1BERl9BU1NFVFN9LyR7ZmlsZX1gLCBzb3VyY2UgfSk7XG4gICAgICB9XG4gICAgfSxcbiAgfTtcbn07XG5cbmV4cG9ydCBkZWZhdWx0IGRlZmluZUNvbmZpZyh7XG4gIG1haW46IHtcbiAgICBidWlsZDoge1xuICAgICAgcm9sbGRvd25PcHRpb25zOiB7XG4gICAgICAgIGlucHV0OiB7XG4gICAgICAgICAgaW5kZXg6IHJlc29sdmUocm9vdCwgXCJzcmMvbWFpbi9pbmRleC50c1wiKSxcbiAgICAgICAgICBob3N0OiByZXF1aXJlLnJlc29sdmUoXCJAc3RhcmxpZ2h0L2hvc3QvbWFpblwiKSxcbiAgICAgICAgICBcInBkZi1tZWFzdXJlci1wcm9jZXNzXCI6IHJlc29sdmUocm9vdCwgXCJzcmMvbWFpbi9wZGYtbWVhc3VyZXItcHJvY2Vzcy50c1wiKSxcbiAgICAgICAgfSxcbiAgICAgIH0sXG4gICAgfSxcbiAgfSxcbiAgcHJlbG9hZDoge1xuICAgIGJ1aWxkOiB7XG4gICAgICBleHRlcm5hbGl6ZURlcHM6IGZhbHNlLFxuICAgICAgcm9sbGRvd25PcHRpb25zOiB7XG4gICAgICAgIGlucHV0OiB7IGluZGV4OiByZXNvbHZlKHJvb3QsIFwic3JjL3ByZWxvYWQvaW5kZXgudHNcIikgfSxcbiAgICAgICAgb3V0cHV0OiB7IGZvcm1hdDogXCJjanNcIiwgZW50cnlGaWxlTmFtZXM6IFwiW25hbWVdLmNqc1wiIH0sXG4gICAgICB9LFxuICAgIH0sXG4gIH0sXG4gIHJlbmRlcmVyOiB7XG4gICAgcm9vdDogcmVuZGVyZXIsXG4gICAgc2VydmVyOiB7IGhvc3Q6IFwiMTI3LjAuMC4xXCIgfSxcbiAgICBvcHRpbWl6ZURlcHM6IHsgaW5jbHVkZTogW1wiQHN0YXJsaWdodC91aSA+IEBiYXNlLXVpL3JlYWN0XCJdIH0sXG4gICAgYnVpbGQ6IHsgcm9sbGRvd25PcHRpb25zOiB7IGlucHV0OiByZXNvbHZlKHJlbmRlcmVyLCBcImluZGV4Lmh0bWxcIikgfSB9LFxuICAgIHBsdWdpbnM6IFtcbiAgICAgIHRhbnN0YWNrUm91dGVyKHtcbiAgICAgICAgdGFyZ2V0OiBcInJlYWN0XCIsXG4gICAgICAgIGF1dG9Db2RlU3BsaXR0aW5nOiB0cnVlLFxuICAgICAgICBjb2RlU3BsaXR0aW5nT3B0aW9uczogeyBkZWZhdWx0QmVoYXZpb3I6IFtbXCJjb21wb25lbnRcIl1dIH0sXG4gICAgICAgIHJvdXRlc0RpcmVjdG9yeTogcmVzb2x2ZShyZW5kZXJlciwgXCJyb3V0ZXNcIiksXG4gICAgICAgIGdlbmVyYXRlZFJvdXRlVHJlZTogcmVzb2x2ZShyZW5kZXJlciwgXCJyb3V0ZVRyZWUuZ2VuLnRzXCIpLFxuICAgICAgfSksXG4gICAgICByZWFjdCh7IGNvbXBpbGVyOiB0cnVlIH0pLFxuICAgICAgdGFpbHdpbmRjc3MoKSxcbiAgICAgIHBkZkFzc2V0cygpLFxuICAgICAgZGV2SW5zdGFuY2VMYWJlbCgpLFxuICAgIF0sXG4gIH0sXG59KTtcbiJdLCJtYXBwaW5ncyI6Ijs7Ozs7Ozs7O0FBQThiLE1BQWEsYUFBYTtBQ1d4ZCxNQUFNLFVBQVUsY0FBQSxnSEFBNkI7QUFDN0MsTUFBTSxPQUFPLFlBQVk7QUFDekIsTUFBTSxXQUFXLFFBQVEsTUFBTSxjQUFjO0FBRTdDLE1BQU0sT0FBTyxTQUFpQixTQUFTLE9BQU8sUUFBUTtDQUFFLEtBQUs7Q0FBTSxVQUFVO0FBQU8sQ0FBQyxDQUFDLENBQUMsS0FBSztBQUU1RixNQUFNLGNBQWMsU0FBaUIsS0FBSyxRQUFRLFlBQVksU0FBUyxLQUFLLEtBQUssV0FBVyxDQUFDLEVBQUUsRUFBRTtBQUVqRyxNQUFNLDBCQUFrQztDQUN0QyxNQUFNO0NBQ04sT0FBTztDQUNQLDBCQUEwQjtFQUN4QixNQUFNLFNBQVMsSUFBSSw2QkFBNkI7RUFDaEQsT0FBTyxDQUNMO0dBQ0UsS0FBSztHQUNMLE9BQU8sRUFDTCxPQUNFLDBNQUNKO0dBQ0EsVUFBVSxXQUFXLFdBQVcsU0FBUyxJQUFJLHdCQUF3QixJQUFJLE1BQU07R0FDL0UsVUFBVTtFQUNaLENBQ0Y7Q0FDRjtBQUNGO0FBRUEsTUFBTSxrQkFBa0I7Q0FBQztDQUFpQztDQUFvQjtBQUF5QjtBQUV2RyxNQUFNLGtCQUEwQjtDQUM5QixNQUFNLFNBQVMsY0FBYyxRQUFRLFFBQVEsdUJBQXVCLENBQUM7Q0FDckUsTUFBTSxRQUFRLFFBQVEsT0FBTyxRQUFRLHlCQUF5QixDQUFDO0NBQy9ELE1BQU0sUUFBUSxJQUFJLFdBQVc7Q0FDN0IsT0FBTztFQUNMLE1BQU07RUFDTixrQkFBa0IsRUFBRSxrQkFBa0I7R0FDcEMsWUFBWSxLQUFLLFNBQVMsV0FBVyxTQUFTO0lBQzVDLElBQUksUUFBUSxLQUFLLFdBQVcsS0FBSyxHQUFHLFFBQVEsTUFBTSxPQUFPLE1BQU0sR0FBRyxRQUFRLElBQUksTUFBTSxNQUFNLE1BQU07SUFDaEcsS0FBSztHQUNQLENBQUM7RUFDSDtFQUNBLE1BQU0saUJBQWlCO0dBQ3JCLFdBQVcsTUFBTSxRQUFRLEtBQUssaUJBQWlCLEVBQUUsS0FBSyxNQUFNLENBQUMsR0FBRztJQUM5RCxNQUFNLFNBQVMsTUFBTSxTQUFTLEtBQUssT0FBTyxJQUFJLENBQUM7SUFDL0MsS0FBSyxTQUFTO0tBQUUsTUFBTTtLQUFTLFVBQVUsR0FBRyxXQUFXLEdBQUc7S0FBUTtJQUFPLENBQUM7R0FDNUU7RUFDRjtDQUNGO0FBQ0Y7QUFFQSxJQUFBLCtCQUFlLGFBQWE7Q0FDMUIsTUFBTSxFQUNKLE9BQU8sRUFDTCxpQkFBaUIsRUFDZixPQUFPO0VBQ0wsT0FBTyxRQUFRLE1BQU0sbUJBQW1CO0VBQ3hDLE1BQU0sUUFBUSxRQUFRLHNCQUFzQjtFQUM1Qyx3QkFBd0IsUUFBUSxNQUFNLGtDQUFrQztDQUMxRSxFQUNGLEVBQ0YsRUFDRjtDQUNBLFNBQVMsRUFDUCxPQUFPO0VBQ0wsaUJBQWlCO0VBQ2pCLGlCQUFpQjtHQUNmLE9BQU8sRUFBRSxPQUFPLFFBQVEsTUFBTSxzQkFBc0IsRUFBRTtHQUN0RCxRQUFRO0lBQUUsUUFBUTtJQUFPLGdCQUFnQjtHQUFhO0VBQ3hEO0NBQ0YsRUFDRjtDQUNBLFVBQVU7RUFDUixNQUFNO0VBQ04sUUFBUSxFQUFFLE1BQU0sWUFBWTtFQUM1QixjQUFjLEVBQUUsU0FBUyxDQUFDLGdDQUFnQyxFQUFFO0VBQzVELE9BQU8sRUFBRSxpQkFBaUIsRUFBRSxPQUFPLFFBQVEsVUFBVSxZQUFZLEVBQUUsRUFBRTtFQUNyRSxTQUFTO0dBQ1AsZUFBZTtJQUNiLFFBQVE7SUFDUixtQkFBbUI7SUFDbkIsc0JBQXNCLEVBQUUsaUJBQWlCLENBQUMsQ0FBQyxXQUFXLENBQUMsRUFBRTtJQUN6RCxpQkFBaUIsUUFBUSxVQUFVLFFBQVE7SUFDM0Msb0JBQW9CLFFBQVEsVUFBVSxrQkFBa0I7R0FDMUQsQ0FBQztHQUNELE1BQU0sRUFBRSxVQUFVLEtBQUssQ0FBQztHQUN4QixZQUFZO0dBQ1osVUFBVTtHQUNWLGlCQUFpQjtFQUNuQjtDQUNGO0FBQ0YsQ0FBQyJ9