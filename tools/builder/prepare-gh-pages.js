const { join, dirname } = require("path");
const { readdirSync, existsSync, statSync, rmSync, mkdirSync, createWriteStream, copyFileSync, readFileSync, writeFileSync } = require("fs");
const { exec } = require("child_process");
const utils = require("util");
const execute = utils.promisify(exec);

const { ZipArchive } = require("archiver");
const fg = require('fast-glob');

const sanitize = require("./sanitze");
const yaml = require('js-yaml');

const cwd = process.cwd();

function zipDirectory(sourceDir, outPath) {
	const archive = new ZipArchive({ zlib: { level: 9 }});
	const stream = createWriteStream(outPath);

	return new Promise((resolve, reject) => {
	  archive
		.glob("**/*", {
			cwd: sourceDir,
			ignore: ["dist/**", "node_modules/**"]
		})
		.on('error', err => reject(err))
		.pipe(stream)
	  ;

	  stream.on('close', () => resolve());
	  archive.finalize();
	});
}

function getTutorials() {
	const packagesDir = join(cwd, "packages");
	return readdirSync(packagesDir).filter((entry) =>
		statSync(join(packagesDir, entry)).isDirectory() &&
		existsSync(join(packagesDir, entry, "steps"))
	);
}

function getSteps(tutorialDir) {
	let steps = readdirSync(join(tutorialDir, "steps"));
	return steps.filter((step) => statSync(join(tutorialDir, "steps", step)).isDirectory());
}

function removeTSfromPackageJSON(packageJson) {
	delete packageJson.devDependencies.typescript;
	delete packageJson.devDependencies["@openui5/types"];
	delete packageJson.devDependencies["ui5-tooling-transpile"];
	delete packageJson.devDependencies["@ui5/ts-interface-generator"];
	delete packageJson.scripts.typecheck;
	return packageJson;
}

function removeTSfromUI5YAML(ui5yaml) {
	delete ui5yaml.builder;
	if (ui5yaml?.server?.customMiddleware) {
		const tsOnlyMiddlewares = ["ui5-tooling-transpile-middleware"];
		ui5yaml.server.customMiddleware = ui5yaml.server.customMiddleware.filter((middleware) => !tsOnlyMiddlewares.includes(middleware.name));
	}
	return ui5yaml;
}

(async function() {

	if (existsSync(join(cwd, "dist"))) {
		rmSync(join(cwd, "dist"), { recursive: true });
	}
	mkdirSync(join(cwd, "dist"), { recursive: true });

	console.log(`👉 Copying root README.md...`);
	// Display titles for the per-tutorial breadcrumb, read from each tutorial's
	// overview README (first `# ` heading). Populated once the tutorials are
	// known (see below); step pages get a breadcrumb injected in rewriteLinks.
	const tutorialTitles = {};

	function extractTitle(readmePath) {
		const md = readFileSync(readmePath, { encoding: "utf8" });
		const match = md.match(/^#\s+(.+)$/m);
		return match ? match[1].trim() : null;
	}

	// Build a "UI5 Tutorials › <Tutorial>" breadcrumb for step pages only. The
	// tutorial name links to that tutorial's overview so a reader can get back
	// to it (not just to the repo root). Links are relative to the page's depth
	// so they work under the site's `/tutorials/` base path. Returns "" for the
	// root index and tutorial-overview pages.
	function breadcrumbFor(permalink) {
		const match = permalink.match(/^([^/]+)\/(?:build\/[^/]+\/README|steps\/[^/]+\/index)\.html$/);
		if (!match) {
			return "";
		}
		const slug = match[1];
		const title = tutorialTitles[slug] || slug;
		const depth = permalink.split("/").length - 1; // directories above the file
		const up = (n) => "../".repeat(n);
		const rootHref = `${up(depth)}index.html`;
		const overviewHref = `${up(depth - 1)}index.html`;
		return (
			`<nav class="tutorial-breadcrumb">` +
			`<a href="${rootHref}">UI5 Tutorials</a>` +
			` <span class="tutorial-breadcrumb-sep">&rsaquo;</span> ` +
			`<a href="${overviewHref}">${title}</a>` +
			`</nav>\n\n`
		);
	}

	function escapeCodeBlocks(content) {
		// Jekyll/Liquid (used by GitHub Pages) interprets `{{ ... }}` and `{% ... %}`
		// inside the markdown. Code snippets (fenced blocks and inline code) often
		// contain handlebars-style placeholders like `{{appTitle}}` that must be
		// preserved verbatim. Wrap them in `{% raw %}` / `{% endraw %}` so Liquid
		// leaves them untouched.
		// Fenced code blocks (``` ... ``` or ~~~ ... ~~~).
		content = content.replace(/(^|\n)(```|~~~)([^\n]*)\n([\s\S]*?)\n\2(?=\n|$)/g,
			(match, lead, fence, info, body) => `${lead}{% raw %}\n${fence}${info}\n${body}\n${fence}\n{% endraw %}`);
		// Inline code spans (single or double backticks) on a single line.
		content = content.replace(/(`+)(?!`)([^\n`][^\n]*?)\1/g, (match, ticks, body) => {
			if (!body.includes("{{") && !body.includes("{%")) {
				return match;
			}
			return `{% raw %}${ticks}${body}${ticks}{% endraw %}`;
		});
		return content;
	}
	function rewriteLinks(file, languageToggle = true) {
		let permalink = file.split("dist/")[1].replace(".md", ".html");
		const title = "OpenUI5 Tutorials";
		const breadcrumb = breadcrumbFor(permalink);
		// Documentation-only tutorials ("sources": false) have no TS/JS variants,
		// so the global language switch is suppressed via a hidden marker the
		// client-side runtime (assets/js/custom.js) checks for.
		const marker = languageToggle ? "" : `<div data-no-language-toggle hidden></div>\n\n`;
		let content = `---\nlayout: default\ntitle: ${title}\npermalink: ${permalink}\n---\n\n${marker}${breadcrumb}${readFileSync(file, { encoding: "utf8"})}`;
		content = content.replace(/README\.md/g, "index.html");
		content = content.replace(/\.\/packages\//g, "./");
		content = content.replace(/\[LICENSE\]\([\.\/\w]*\)/g, "[LICENSE](https://github.com/UI5/tutorials/blob/-/LICENSE)");
		content = escapeCodeBlocks(content);
		writeFileSync(file, content, { encoding: "utf8" });
	}

	copyFileSync(join(cwd, "README.md"), join(cwd, "dist/index.md"));
	rewriteLinks(join(cwd, "dist/index.md"), false);
	copyFileSync(join(cwd, "404.html"), join(cwd, "dist/404.html"));

	console.log(`  🌅 Copying _includes....`);
	const includes = fg.globSync(["**/*"], { cwd: join(cwd, "_includes") });
	includes.forEach((asset) => {
		mkdirSync(dirname(join(cwd, `dist/_includes/${asset}`)), { recursive: true });
		copyFileSync(join(cwd, "_includes", asset), join(cwd, `dist/_includes/${asset}`));
	});

	console.log(`  🌅 Copying _layouts....`);
	const layouts = fg.globSync(["**/*"], { cwd: join(cwd, "_layouts") });
	layouts.forEach((asset) => {
		mkdirSync(dirname(join(cwd, `dist/_layouts/${asset}`)), { recursive: true });
		copyFileSync(join(cwd, "_layouts", asset), join(cwd, `dist/_layouts/${asset}`));
	});

	console.log(`  🌅 Copying root assets....`);
	const rootAssets = fg.globSync(["**/*"], { cwd: join(cwd, "assets") });
	rootAssets.forEach((asset) => {
		mkdirSync(dirname(join(cwd, `dist/assets/${asset}`)), { recursive: true });
		copyFileSync(join(cwd, "assets", asset), join(cwd, `dist/assets/${asset}`));
	});

	const tutorials = getTutorials();
	console.log(`👉 Found tutorials: ${tutorials.join(", ")}`);

	// Read each tutorial's display title up front so step-page breadcrumbs
	// (injected by rewriteLinks) can name the tutorial they belong to.
	for (const tutorial of tutorials) {
		const overview = join(cwd, "packages", tutorial, "README.md");
		if (existsSync(overview)) {
			tutorialTitles[tutorial] = extractTitle(overview) || tutorial;
		}
	}

	for (const tutorial of tutorials) {
		const tutorialDir = join(cwd, "packages", tutorial);
		const distTutorialDir = join(cwd, "dist", tutorial);
		const steps = getSteps(tutorialDir);

		const stepsJsonPath = join(tutorialDir, "steps.json");
		const hasSources = !existsSync(stepsJsonPath) || JSON.parse(readFileSync(stepsJsonPath, { encoding: "utf8" })).sources !== false;

		console.log(`\n📦 Processing tutorial: ${tutorial} (${steps.length} steps)`);

		mkdirSync(distTutorialDir, { recursive: true });

		console.log(`  👉 Copying tutorial README.md...`);
		if (existsSync(join(tutorialDir, "README.md"))) {
			copyFileSync(join(tutorialDir, "README.md"), join(distTutorialDir, "index.md"));
			rewriteLinks(join(distTutorialDir, "index.md"), hasSources);
		}

		const extraMarkdown = fg.globSync(["*.md"], { cwd: tutorialDir }).filter(f => f !== "README.md");
		if (extraMarkdown.length > 0) {
			console.log(`  👉 Copying extra markdown files: ${extraMarkdown.join(", ")}...`);
			extraMarkdown.forEach((mdFile) => {
				copyFileSync(join(tutorialDir, mdFile), join(distTutorialDir, mdFile));
				rewriteLinks(join(distTutorialDir, mdFile), hasSources);
			});
		}

		if (existsSync(join(tutorialDir, "steps.json"))) {
			copyFileSync(join(tutorialDir, "steps.json"), join(distTutorialDir, "steps.json"));
		}

		if (existsSync(join(tutorialDir, "assets"))) {
			console.log(`  🌅 Copying tutorial assets...`);
			const tutorialAssets = fg.globSync(["**/*"], { cwd: join(tutorialDir, "assets") });
			tutorialAssets.forEach((asset) => {
				mkdirSync(dirname(join(distTutorialDir, "assets", asset)), { recursive: true });
				copyFileSync(join(tutorialDir, "assets", asset), join(distTutorialDir, "assets", asset));
			});
		}

		if (hasSources) {
			console.log(`  👉 Zipping TypeScript sources...`);
			await Promise.all(steps.map((step) => {
				return zipDirectory(
					join(tutorialDir, "steps", step),
					join(distTutorialDir, `${tutorial}-step-${step}.zip`)
				);
			}));
		}

		const buildDir = join(distTutorialDir, "build");
		if (hasSources) {
			mkdirSync(buildDir, { recursive: true });
		}

		if (hasSources) {
			console.log(`  👉 Building steps...`);
			for (const step of steps) {
				console.log(`    👉 Building step ${step}...`);
				await execute(`npx ui5 build --dest ${join(buildDir, step)}`, {
					cwd: join(tutorialDir, "steps", step)
				});
			}
		}

		console.log(`  👉 Copying step README.md files...`);
		const readmes = fg.globSync(["steps/*/README.md"], { cwd: tutorialDir });
		readmes.forEach((readme) => {
			const [, , step] = readme.match("steps/((.*)/README.md)");
			if (hasSources) {
				mkdirSync(join(buildDir, step), { recursive: true });
				copyFileSync(join(tutorialDir, readme), join(buildDir, step, "README.md"));
				rewriteLinks(join(buildDir, step, "README.md"), hasSources);
			} else {
				// Doc-only tutorials: place steps at steps/<step>/index.md so that the
				// overview's README.md→index.html-rewritten links (steps/NN/index.html) resolve.
				mkdirSync(join(distTutorialDir, "steps", step), { recursive: true });
				copyFileSync(join(tutorialDir, readme), join(distTutorialDir, "steps", step, "index.md"));
				rewriteLinks(join(distTutorialDir, "steps", step, "index.md"), hasSources);
			}
		});

		console.log(`  🌅 Copying step assets...`);
		const assets = fg.globSync(["steps/*/assets/**/*"], { cwd: tutorialDir });
		assets.forEach((asset) => {
			const [, step, assetFile] = asset.match("steps/(.*)/assets/(.*)");
			const destBase = hasSources ? join(buildDir, step) : join(distTutorialDir, "steps", step);
			mkdirSync(dirname(join(destBase, "assets", assetFile)), { recursive: true });
			copyFileSync(join(tutorialDir, "steps", step, "assets", assetFile), join(destBase, "assets", assetFile));
		});

		if (hasSources) {
			console.log(`  👉 Generating JavaScript sources...`);
			await Promise.all(steps.map((step) => {
				const jsStepBaseDir = join(tutorialDir, "steps", step);
				const buildOutputDir = join(buildDir, step);
				const targetDir = join(distTutorialDir, "steps", step);

				console.log(`    👉 Generating sources for step ${step}...`);

				const files = fg.sync(["**/*"], { cwd: jsStepBaseDir, dot: true });
				files.forEach((file) => {
					const source = join(jsStepBaseDir, file);
					const target = join(targetDir, file);
					if (file.endsWith(".ts") && file.startsWith("webapp")) {
						const outputFile = file.substring(7, file.length - 3);
						let sourceJS;
						if (file.endsWith("controller.ts")) {
							sourceJS = join(buildOutputDir, `${outputFile.substring(0, outputFile.length - 11)}-dbg.controller.js`);
						} else if (!file.endsWith(".d.ts")) {
							sourceJS = join(buildOutputDir, `${outputFile}-dbg.js`);
						}

						if (!file.endsWith(".d.ts")) {
							if (existsSync(sourceJS)) {
								const targetJS = target.replace(/\.ts$/, ".js");
								mkdirSync(dirname(targetJS), { recursive: true });
								let content = readFileSync(sourceJS, { encoding: "utf8" });
								content = sanitize(content);
								writeFileSync(targetJS, content, { encoding: "utf8" });
							} else {
								console.error("No JS file found for", source);
							}
						}
					} else if(file === "package.json") {
						const packageJson = removeTSfromPackageJSON(JSON.parse(readFileSync(source, { encoding: "utf8" })));
						writeFileSync(target, JSON.stringify(packageJson, null, 2), { encoding: "utf8" });
					} else if(file.endsWith(".yaml")) {
						const ui5yaml = removeTSfromUI5YAML(yaml.load(readFileSync(source, { encoding: "utf8" })));
						writeFileSync(target, yaml.dump(ui5yaml));
					} else if (file.endsWith("README.md")) {
						let content = escapeCodeBlocks(readFileSync(source, { encoding: "utf8"}));
						mkdirSync(dirname(target), { recursive: true });
						writeFileSync(target, content, { encoding: "utf8" });
					} else if (file !== "tsconfig.json") {
						mkdirSync(dirname(target), { recursive: true });
						copyFileSync(source, target);
					}
				});

				return zipDirectory(
					join(distTutorialDir, "steps", step),
					join(distTutorialDir, `${tutorial}-step-${step}-js.zip`)
				);
			}));
		}
	}

}());
