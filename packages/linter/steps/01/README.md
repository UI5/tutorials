# Step 1: Introduction & Setup

## 1.1 What is UI5 Linter?

UI5 linter is a static code analysis tool that scans your OpenUI5 project and reports issues before they cause problems at runtime. It checks for:

- Deprecated UI5 APIs and patterns
- Global variable usage
- Synchronous loading patterns
- Content Security Policy (CSP) violations
- `manifest.json` configuration problems

## 1.2 Project Setup

> 📝
> If you see an error like `npm: command not found`, you need to install Node.js first. Grab the LTS version from [nodejs.org](https://nodejs.org/).

[📥 Download the starting app](https://ui5.github.io/tutorials/linter/assets/linter-app.zip)

Download and extract the ZIP, then open a terminal in the extracted folder and run:

```bash
# Initialize a Git repository so you can inspect diffs in later steps
git init
git add .
git commit -m "chore: unmodified starter app"

# Install dependencies — this also installs @ui5/linter as a dev dependency
npm install

# Start the UI5 CLI dev server
npm start
```

UI5 linter is already listed as a dev dependency in `package.json`, so `npm install` is all you need. Install it per-project like this rather than globally — it pins the version in `package-lock.json` and ensures everyone on the team and in CI uses the same version. You can invoke it directly via the `npm run lint` script or with `npx ui5lint`.

Open [`http://localhost:8080/index.html`](http://localhost:8080/index.html) in your browser. You should see a simple Todo application. The app intentionally contains several legacy code patterns that you will identify and fix throughout this tutorial.

***

**Next:** [Step 2: Running UI5 Linter](../02/README.md)
