export const contentStyles = `
  .wa-highlight {
    outline: 3px solid #2f80ed !important;
    outline-offset: 2px !important;
    border-radius: 4px !important;
  }
  .wa-highlight[data-wa-status="approved"] { outline-color: #168a45 !important; }
  .wa-highlight[data-wa-status="needs_review"] { outline-color: #d28a00 !important; }
  .wa-highlight[data-wa-status="needs_ai"] { outline-color: #7257d5 !important; }
  .wa-highlight[data-wa-status="failed"] { outline-color: #c92a2a !important; }
  #wa-panel {
    position: fixed;
    top: 16px;
    right: 16px;
    z-index: 2147483647;
    width: 380px;
    max-height: calc(100vh - 32px);
    overflow: auto;
    background: #fbfaf6;
    color: #1d2528;
    border: 1px solid #d8d1c4;
    box-shadow: 0 18px 60px rgba(0,0,0,.22);
    border-radius: 14px;
    font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  #wa-panel * { box-sizing: border-box; }
  .wa-header { padding: 14px 16px; border-bottom: 1px solid #e4ded2; }
  .wa-header h2 { font-size: 16px; margin: 0 0 4px; }
  .wa-header p { font-size: 12px; margin: 0; color: #5b6469; }
  .wa-actions { display: flex; gap: 8px; padding: 12px 16px; border-bottom: 1px solid #e4ded2; }
  .wa-button {
    border: 0;
    border-radius: 999px;
    background: #1d2528;
    color: #fff;
    cursor: pointer;
    font-weight: 700;
    padding: 8px 11px;
    font-size: 12px;
  }
  .wa-button.secondary { background: #e9e1d4; color: #1d2528; }
  .wa-field { padding: 12px 16px; border-bottom: 1px solid #eee7dc; }
  .wa-field-title { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; font-weight: 800; }
  .wa-badge { border-radius: 999px; padding: 2px 7px; font-size: 10px; background: #e9e1d4; white-space: nowrap; }
  .wa-field small { display: block; margin: 5px 0; color: #5b6469; }
  .wa-field textarea, .wa-field input {
    width: 100%;
    border: 1px solid #d8d1c4;
    border-radius: 8px;
    padding: 8px;
    background: #fff;
    color: #1d2528;
    font: inherit;
    font-size: 12px;
  }
  .wa-field-row { display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
  .wa-toast {
    position: fixed;
    left: 16px;
    bottom: 16px;
    z-index: 2147483647;
    background: #1d2528;
    color: #fff;
    padding: 10px 12px;
    border-radius: 10px;
    max-width: 360px;
    font-family: ui-sans-serif, system-ui, sans-serif;
    font-size: 13px;
    box-shadow: 0 12px 36px rgba(0,0,0,.2);
  }
`;
