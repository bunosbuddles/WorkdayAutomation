# Workday Autofill Extension MVP

Local-first Chrome extension for user-approved Workday application autofill.

## Install for Development

```bash
npm install
npm run build
```

Then open Chrome Extensions, enable Developer Mode, and load `dist/` as an unpacked extension.

## Workflow

1. Configure profile defaults, proof points, API key, and resume in Options.
2. Open a Workday application form.
3. Click the extension icon and choose **Analyze form**.
4. Review inline highlights and the injected panel.
5. Approve or edit fields.
6. Click **Generate** only for free-text answers that should use the LLM.
7. Click **Fill Approved**.
8. Review the Workday page and submit manually.

The extension never clicks submit and never calls the LLM without an explicit Generate action.
