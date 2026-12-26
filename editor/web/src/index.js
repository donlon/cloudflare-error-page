/*
  Editor logic
  - initialConfig: provided default config (from your JSON)
  - render(): placeholder that generates HTML and writes to iframe.srcdoc
  - inputs call render() on change
  - "Open in new tab" opens the rendered HTML in a new window using a blob URL
*/
import Modal from 'bootstrap/js/src/modal.js';
import Popover from 'bootstrap/js/src/popover.js';
import Prism from 'prismjs';
import 'prismjs/components/prism-json.js';
import 'prismjs/components/prism-python.js';
import { render as render_cf_error_page } from 'cloudflare-error-page';

import './index.css';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'prismjs/themes/prism.css';

import { jsCodeGen, jsonCodeGen, pythonCodeGen } from './codegen';

if (window.top !== window) {
  new Modal('#notOriginalDialog').show();
}

// can be changed if specified by '?from=<name>'
let initialConfig = {
  title: 'Internal server error',
  error_code: '500',
  more_information: {
    hidden: false,
    text: 'cloudflare.com',
    for: 'more information',
  },
  browser_status: {
    status: 'ok',
    location: 'You',
    name: 'Browser',
    status_text: 'Working',
  },
  cloudflare_status: {
    status: 'error',
    name: 'Cloudflare',
    status_text: 'Error',
  },
  host_status: {
    status: 'ok',
    location: 'Website',
    name: 'Host',
    status_text: 'Working',
  },
  error_source: 'cloudflare',
  what_happened: "There is an internal server error on Cloudflare's network.",
  what_can_i_do: 'Please try again in a few minutes.',
};

// Demo presets (content brief — replace or expand as needed)
const PRESETS = {
  default: structuredClone(initialConfig),
  empty: {},
  outage: {
    title: 'Internal server error',
    error_code: '500',
    browser_status: {
      status: 'ok',
    },
    cloudflare_status: {
      status: 'error',
      status_text: 'Down',
    },
    host_status: {
      status: 'ok',
      location: 'example.com',
      status_text: 'Live',
    },
    error_source: 'cloudflare',
    connection_style: 'animated',
    what_happened: "There is an internal server error on Cloudflare's network.",
    what_can_i_do: 'Please try again in a few minutes.',
  },
  catastrophic: {
    title: 'Catastrophic infrastructure failure',
    error_code: '500',
    more_information: {
      for: 'no help at all',
    },
    browser_status: {
      status: 'error',
      status_text: 'Out of Memory',
    },
    cloudflare_status: {
      status: 'error',
      location: 'Everywhere',
      status_text: 'Error',
    },
    host_status: {
      status: 'error',
      location: 'example.com',
      status_text: 'On Fire',
    },
    error_source: 'cloudflare',
    what_happened: 'There is a catastrophic failure.',
    what_can_i_do: 'Please try again in a few years.',
  },
  working: {
    title: 'Web server is working',
    error_code: '200',
    more_information: {
      hidden: true,
    },
    browser_status: {
      status: 'ok',
      status_text: 'Seems Working',
    },
    cloudflare_status: {
      status: 'ok',
      status_text: 'Often Working',
    },
    host_status: {
      status: 'ok',
      location: 'example.com',
      status_text: 'Almost Working',
    },
    error_source: 'host',
    what_happened: 'This site is still working. And it looks great.',
    what_can_i_do: 'Visit the site before it crashes someday.',
  },
  teapot: {
    title: "I'm a Teapot",
    error_code: '418',
    more_information: {
      text: 'rfc2324',
      link: 'https://www.rfc-editor.org/rfc/rfc2324',
    },
    browser_status: {
      status: 'ok',
    },
    cloudflare_status: {
      status: 'ok',
    },
    host_status: {
      status: 'ok',
      location: 'Teapot',
    },
    error_source: 'host',
    what_happened: 'The server can not brew coffee for it is a teapot.',
    what_can_i_do: 'Please try a different coffee machine.',
  },
  consensual: {
    title: 'The Myth Of "Consensual" Internet',
    error_code: 'lmao',
    more_information: {
      hidden: false,
      text: 'r/ProgrammerHumor',
      link: 'https://redd.it/1p2yola',
    },
    browser_status: {
      status: 'ok',
      location: 'You',
      name: 'Browser',
      status_text: 'I Consent',
    },
    cloudflare_status: {
      status: 'error',
      location: 'F***ing Everywhere',
      name: 'Cloudflare',
      status_text: "I Don't!",
    },
    host_status: {
      status: 'ok',
      location: 'Remote',
      name: 'Host',
      status_text: 'I Consent',
    },
    error_source: 'cloudflare',
    what_happened: "Isn't There Someone You Forgot To Ask?",
    what_can_i_do: 'Kill Yourself',
  },
};

function extractUrlParam(str, key) {
  const urlParams = new URLSearchParams(str);
  return urlParams.get(key);
}
function getDefaultPresetName() {
  const key = 'from';
  let name = extractUrlParam(window.location.search, key);
  if (!name) {
    name = extractUrlParam(window.location.hash.substring(1), key);
  }
  if (name) {
    name = name.replace(/[^\w\d]/g, '');
  }
  return name;
}
const defaultPresetName = getDefaultPresetName();
if (defaultPresetName && defaultPresetName.indexOf('/') < 0) {
  fetch(`../s/${defaultPresetName}`, {
    headers: {
      Accept: 'application/json',
    },
  })
    .then((response) => {
      if (!response.ok) {
        throw new Error('failed to get preset');
      }
      return response.json();
    })
    .then((result) => {
      if (result.status != 'ok') {
        return;
      }
      console.log(result.parameters);
      initialConfig = result.parameters;
      loadConfig(initialConfig);
      render();
    });
}

/* Utilities */
function $(id) {
  return document.getElementById(id);
}

/* Fill form from config */
function loadConfig(cfg) {
  $('title').value = cfg.title ?? '';
  $('error_code').value = cfg.error_code ?? '';

  $('more_hidden').checked = !!(cfg.more_information && cfg.more_information.hidden);
  $('more_text').value = cfg.more_information?.text ?? '';
  $('more_link').value = cfg.more_information?.link ?? '';
  $('more_for').value = cfg.more_information?.for ?? '';

  $('browser_status').value = cfg.browser_status?.status ?? 'ok';
  $('browser_location').value = cfg.browser_status?.location ?? '';
  $('browser_name').value = cfg.browser_status?.name ?? '';
  $('browser_status_text').value = cfg.browser_status?.status_text ?? '';

  $('cloudflare_status').value = cfg.cloudflare_status?.status ?? 'ok';
  $('cloudflare_location').value = cfg.cloudflare_status?.location ?? '';
  $('cloudflare_name').value = cfg.cloudflare_status?.name ?? '';
  $('cloudflare_status_text').value = cfg.cloudflare_status?.status_text ?? '';

  $('host_status').value = cfg.host_status?.status ?? 'ok';
  $('host_location').value = cfg.host_status?.location ?? '';
  $('host_name').value = cfg.host_status?.name ?? '';
  $('host_status_text').value = cfg.host_status?.status_text ?? '';

  if (cfg.error_source === 'browser') $('err_browser').checked = true;
  else if (cfg.error_source === 'cloudflare') $('err_cloudflare').checked = true;
  else $('err_host').checked = true;

  $('connection_style').value = cfg.connection_style ?? 'none';

  $('what_happened').value = cfg.what_happened ?? '';
  $('what_can_i_do').value = cfg.what_can_i_do ?? '';

  $('perf_text').value = cfg.perf_sec_by?.text ?? '';
  $('perf_link').value = cfg.perf_sec_by?.link ?? '';
}

/* Read config from form inputs */
function readConfig() {
  return {
    title: $('title').value,
    error_code: $('error_code').value,
    more_information: {
      hidden: !!$('more_hidden').checked,
      text: $('more_text').value,
      link: $('more_link').value,
      for: $('more_for').value,
    },
    browser_status: {
      status: $('browser_status').value,
      location: $('browser_location').value,
      name: $('browser_name').value,
      status_text: $('browser_status_text').value,
    },
    cloudflare_status: {
      status: $('cloudflare_status').value,
      location: $('cloudflare_location').value,
      name: $('cloudflare_name').value,
      status_text: $('cloudflare_status_text').value,
    },
    host_status: {
      status: $('host_status').value,
      location: $('host_location').value,
      name: $('host_name').value,
      status_text: $('host_status_text').value,
    },
    error_source: (
      document.querySelector('input[name="error_source"]:checked') || {
        value: 'host',
      }
    ).value,
    connection_style: $('connection_style').value,
    what_happened: $('what_happened').value,
    what_can_i_do: $('what_can_i_do').value,
    perf_sec_by: {
      text: $('perf_text').value,
      link: $('perf_link').value,
    },
  };
}

function renderEjs(params) {
  return render_cf_error_page(params, false);
}

/* Basic render: build HTML string from config and put into iframe.srcdoc */
function render() {
  const cfg = readConfig();
  window.lastCfg = cfg;

  // TODO: input box for Ray ID / Client IP?
  cfg.ray_id = '0123456789abcdef';
  if (Number.isNaN(Number(cfg.error_code))) {
    cfg.html_title = cfg.title || 'Internal server error';
  }

  let pageHtml = renderEjs(cfg);
  // Write into iframe
  const iframe = $('previewFrame');
  let doc = iframe.contentDocument;
  doc.open();
  doc.write(pageHtml);
  doc.close();

  updateStatusBlock();

  // store last rendered HTML for "open in new tab"
  lastRenderedHtml = pageHtml;
}

/* Open in new tab: create blob and open */
let lastRenderedHtml = '';
function openInNewTab() {
  if (!lastRenderedHtml) render();
  const wnd = window.open();
  wnd.document.documentElement.innerHTML = lastRenderedHtml;
}

let createLinkBusy = false;
function createShareableLink() {
  if (createLinkBusy) return;
  createLinkBusy = true;
  $('shareLink').value = 'Creating...';
  fetch('../s/create', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      parameters: window.lastCfg,
    }),
    signal: AbortSignal.timeout(5000), // timeout
  })
    .then((response) => {
      if (!response.ok) {
        throw new Error('failed to create link');
      }
      return response.json();
    })
    .then((result) => {
      if (result.status != 'ok') {
        throw new Error('failed to create link');
      }
      $('shareLink').value = result.url;
    })
    .catch((e) => {
      alert(e);
      $('shareLink').value = '';
    })
    .finally(() => {
      createLinkBusy = false;
    });
}
function resizePreviewFrame() {
  const iframe = $('previewFrame');
  const height = iframe.contentWindow.document.body.scrollHeight + 2;
  iframe.style.setProperty('--expanded-height', height + 'px');
}

/* Update status block colors based on selected status and error_source */
function updateStatusBlock() {
  const browserOk = $('browser_status').value === 'ok';
  const cfOk = $('cloudflare_status').value === 'ok';
  const hostOk = $('host_status').value === 'ok';

  setBlockClass('block_browser', browserOk ? 'status-ok' : 'status-error');
  setBlockClass('block_cloudflare', cfOk ? 'status-ok' : 'status-error');
  setBlockClass('block_host', hostOk ? 'status-ok' : 'status-error');

  $('browser_status_text').placeholder = browserOk ? 'Working' : 'Error';
  $('cloudflare_status_text').placeholder = cfOk ? 'Working' : 'Error';
  $('host_status_text').placeholder = hostOk ? 'Working' : 'Error';
}

function setBlockClass(id, cls) {
  const el = $(id);
  if (!el) return;
  el.classList.remove('status-ok', 'status-error');
  el.classList.add(cls);
}

/* Wire up events */
// initialize form values from initialConfig
loadConfig(initialConfig);
render();

// On preset change, load preset and render
$('presetSelect').addEventListener('change', (e) => {
  const p = e.target.value;
  if (PRESETS[p]) loadConfig(PRESETS[p]);
  render();
});

// Render / Open button handlers
//   $('btnRender').addEventListener('click', e => { e.preventDefault(); render(); });
$('btnOpen').addEventListener('click', (e) => {
  openInNewTab();
});
$('btnShare').addEventListener('click', (e) => {
  createShareableLink();
});
const shareLinkPopover = new Popover($('btnCopyLink'));
$('btnCopyLink').addEventListener('click', () => {
  const field = $('shareLink');
  field.select();
  navigator.clipboard.writeText(field.value).then(() => {
    shareLinkPopover.show();
    setTimeout(() => {
      shareLinkPopover.hide();
    }, 2000);
  });
});

// Input change -> render
const inputs = document.querySelectorAll('#editorForm input, #editorForm textarea, #editorForm select');
inputs.forEach((inp) => {
  inp.addEventListener('input', () => render());
  // for radio change events (error_source)
  if (inp.type === 'radio') inp.addEventListener('change', () => render());
});

// Automatically update frame height
const observer = new ResizeObserver((entries) => resizePreviewFrame());
const iframe = $('previewFrame');
observer.observe(iframe.contentWindow.document.body);
// resizePreviewFrame()
setInterval(resizePreviewFrame, 1000); // TODO...

function saveFile(content, saveName) {
  const file = new File([content], saveName, {
    type: 'text/plain',
  });
  const url = URL.createObjectURL(file);

  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();

  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}

let saveAsType;
let saveAsContent;

function updateSaveAsDialog(e) {
  if (e) {
    const target = e.target;
    saveAsType = target.dataset.type;
  } else {
    saveAsType = 'json';
  }
  let codegen;
  switch (saveAsType) {
    case 'js':
      codegen = jsCodeGen;
      break;
    case 'json':
      codegen = jsonCodeGen;
      break;
    case 'python':
      codegen = pythonCodeGen;
      break;
  }
  const params = { ...lastCfg };
  delete params.time;
  delete params.ray_id;
  let language;
  if (codegen) {
    saveAsContent = codegen.generate(params);
    language = codegen.language;
  } else if (saveAsType == 'static') {
    render(); // rerender the page
    saveAsContent = lastRenderedHtml;
    language = 'html';
  } else {
    throw new Error('unexpected saveAsType=' + saveAsType);
  }
  const html = Prism.highlight(saveAsContent, Prism.languages[language], language);

  $('saveAsDialogCode').innerHTML = html;
  $('saveAsDialogCode').scrollTop = 0;

  document.querySelectorAll('#saveAsDialogTypes button').forEach((element) => {
    const isCurrent = element.dataset.type == saveAsType;
    if (isCurrent) {
      element.classList.add('active');
    } else {
      element.classList.remove('active');
    }
    element.ariaCurrent = isCurrent;
  });
}
$('saveAsDialog').addEventListener('show.bs.modal', (e) => {
  updateSaveAsDialog();
});
document.querySelectorAll('#saveAsDialogTypes button').forEach((element) => {
  element.addEventListener('click', updateSaveAsDialog);
});

const saveAsDialogCopyPopover = new Popover($('saveAsDialogCopyBtn'));
$('saveAsDialogCopyBtn').addEventListener('click', (e) => {
  navigator.clipboard.writeText(saveAsContent).then(() => {
    saveAsDialogCopyPopover.show();
    setTimeout(() => {
      saveAsDialogCopyPopover.hide();
    }, 2000);
  });
});
/* Drop empty values (null, undefined, '', empty objects/arrays) recursively */
function pruneEmpty(value) {
  if (Array.isArray(value)) {
    const arr = value.map(pruneEmpty).filter((v) => v !== undefined);
    return arr.length ? arr : undefined;
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value)
      .map(([k, v]) => [k, pruneEmpty(v)])
      .filter(([, v]) => v !== undefined);
    return entries.length ? Object.fromEntries(entries) : undefined;
  }
  if (value === null || value === undefined || value === '') return undefined;
  return value;
}

/* Compact YAML-like format: one top-level key per line, nested objects in flow style */
function formatCompactParams(params) {
  const fmtScalar = (v) => {
    if (typeof v !== 'string') return String(v);
    // quote only when the bare string would be ambiguous
    return /^\s|\s$|[,:{}\[\]#"\n]/.test(v) ? JSON.stringify(v) : v;
  };
  const fmt = (v) => {
    if (Array.isArray(v)) return '[' + v.map(fmt).join(', ') + ']';
    if (v && typeof v === 'object') {
      return (
        '{' +
        Object.entries(v)
          .map(([k, x]) => `${k}: ${fmt(x)}`)
          .join(', ') +
        '}'
      );
    }
    return fmtScalar(v);
  };
  const pruned = pruneEmpty(params) ?? {};
  return Object.entries(pruned)
    .map(([k, v]) => `${k}: ${fmt(v)}`)
    .join('\n');
}

function getDeployWithAiPrompt() {
  const params = { ...lastCfg };
  delete params.time;
  delete params.ray_id;
  return [
    'Help me set up an error page for my web server using https://github.com/donlon/cloudflare-error-page. ' +
      'Ask me where the server program is located, and under what conditions this error page should be shown ' +
      '(e.g. for every not-found page, or when an error occurs in an app).\n' +
      'Parameters for the error page (YAML, empty options omitted):\n',
    formatCompactParams(params),
  ];
}
$('deployWithAiDialog').addEventListener('show.bs.modal', (e) => {
  const [instructions, yaml] = getDeployWithAiPrompt();
  const yamlSpan = document.createElement('span');
  yamlSpan.className = 'deploy-with-ai__params';
  yamlSpan.textContent = yaml;
  $('deployWithAiPrompt').replaceChildren(instructions, yamlSpan);
});
const deployWithAiCopyPopover = new Popover($('deployWithAiCopyBtn'));
$('deployWithAiCopyBtn').addEventListener('click', (e) => {
  navigator.clipboard.writeText($('deployWithAiPrompt').textContent).then(() => {
    deployWithAiCopyPopover.show();
    setTimeout(() => {
      deployWithAiCopyPopover.hide();
    }, 2000);
  });
});
function toSnakeCase(str, separator = '_') {
  return str
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}]+/gu, '_') // keep letters & numbers from ALL languages
    .replace(/^_+|_+$/g, '')
    .replaceAll('_', separator);
}
const saveAsExtensions = {
  js: 'js',
  json: 'json',
  python: 'py',
  static: 'html',
};
$('saveAsDialogSaveBtn').addEventListener('click', (e) => {
  let name = lastCfg.title || 'Internal server error';
  switch (saveAsType) {
    case 'js':
    case 'python':
      name += ' example';
      break;
  }
  const separator = saveAsType == 'python' ? '_' : '-';
  const ext = saveAsExtensions[saveAsType] ?? txt;
  const saveName = `${toSnakeCase(name, separator)}.${ext}`;
  saveFile(saveAsContent, saveName);
});
