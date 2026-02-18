document.addEventListener('DOMContentLoaded', function () {
  const jsonInput = document.getElementById('jsonInput');
  const lineCounter = document.getElementById('lineCounter');
  const lineNumbers = document.getElementById('lineNumbers');
  const statusPill = document.querySelector('.status-pill');
  const errorBox = document.querySelector('.error-box');
  const errorMessage = document.querySelector('.error-message');
  const statValues = document.querySelectorAll('.stat-value');
  const warningsCount = document.querySelector('.warnings-count');
  const warningsList = document.querySelector('.warnings-list');
  const sampleBtn = document.getElementById('sampleBtn');

// --- Performance: debounce heavy analysis ---
const ANALYZE_DEBOUNCE_MS = 250; // change to 150 if you want it snappier

function debounce(fn, wait) {
  let t = null;
  return (...args) => {
    if (t) clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

const updateResultsDebounced = debounce(updateResults, ANALYZE_DEBOUNCE_MS);


  // Thresholds
  const DEPTH_WARN_THRESHOLD = 8;
  const ARRAY_OF_OBJECTS_RATIO = 0.70;
  const MISSING_KEY_THRESHOLD = 0.30;
  const NULL_HEAVY_THRESHOLD = 0.50;

  // Step 6 sample JSON (triggers multiple warnings)
  const SAMPLE_JSON = `{
  "users": [
    {
      "id": 1,
      "name": "Alice",
      "email": null,
      "roles": ["admin", 3],
      "profile": {}
    },
    {
      "id": 2,
      "name": "Bob",
      "roles": ["user"],
      "profile": {
        "age": 29
      }
    },
    {
      "id": 3,
      "name": "Charlie",
      "email": null,
      "roles": [],
      "profile": {}
    }
  ],
  "metadata": {},
  "flags": [true, "beta"],
  "history": []
}`;

  function updateLineNumbers() {
    const lines = jsonInput.value.split('\n');
    const lineCount = Math.max(lines.length, 20);
    lineCounter.textContent = `${lineCount} lines`;

    let html = '';
    for (let i = 1; i <= lineCount; i++) html += `<div class="line-number">${i}</div>`;
    lineNumbers.innerHTML = html;
  }

  function setStatus(type) {
    statusPill.textContent = type;
    statusPill.className = `status-pill ${type.toLowerCase()}`;
  }

  function showError(msg) {
    errorBox.classList.remove('hidden');
    errorMessage.textContent = msg;
  }

  function hideError() {
    errorBox.classList.add('hidden');
  }

  function updateStats(keys, depth, arrays, objects) {
    statValues[0].textContent = keys;
    statValues[1].textContent = depth;
    statValues[2].textContent = arrays;
    statValues[3].textContent = objects;
  }

  function computeStatsOnly(root) {
    const stack = [{ value: root, depth: 1 }];
    let keys = 0, objects = 0, arrays = 0, maxDepth = 0;

    while (stack.length) {
      const { value, depth } = stack.pop();
      maxDepth = Math.max(maxDepth, depth);

      if (value === null || typeof value !== 'object') continue;

      if (Array.isArray(value)) {
        arrays++;
        for (let i = value.length - 1; i >= 0; i--) stack.push({ value: value[i], depth: depth + 1 });
      } else {
        objects++;
        const k = Object.keys(value);
        keys += k.length;
        for (let i = k.length - 1; i >= 0; i--) stack.push({ value: value[k[i]], depth: depth + 1 });
      }
    }

    return { keys, objects, arrays, depth: maxDepth };
  }

  function getValueCategory(v) {
    if (v === null) return 'null';
    if (Array.isArray(v)) return 'array';
    if (typeof v === 'object') return 'object';
    if (typeof v === 'boolean') return 'boolean';
    if (typeof v === 'number') return 'number';
    if (typeof v === 'string') return 'string';
    return 'unknown';
  }

  function pathToString(pathArray) {
    if (!pathArray || pathArray.length === 0) return '$';
    let s = '$';
    for (const comp of pathArray) {
      if (comp.type === 'array') s += `[${comp.index}]`;
      else if (comp.type === 'object') s += `.${comp.key}`;
    }
    return s;
  }

  function analyzeWarnings(root, stats) {
    const warnings = [];
    let id = 1;

    function emit(severity, title, message, pathArrOrString) {
      warnings.push({
        id: String(id++),
        severity,
        title,
        message,
        path: Array.isArray(pathArrOrString) ? pathToString(pathArrOrString) : pathArrOrString
      });
    }

    const stack = [{ value: root, path: [] }];

    while (stack.length) {
      const { value, path } = stack.pop();

      if (value === null || typeof value !== 'object') continue;

      if (Array.isArray(value)) {
        // Empty array
        if (value.length === 0) {
          emit('INFO', 'Empty array', 'Empty arrays often indicate missing data', path);
        } else {
          // Mixed array types
          const cats = new Set();
          for (let i = 0; i < value.length; i++) cats.add(getValueCategory(value[i]));
          if (cats.size > 1) {
            emit('RISK', 'Mixed array types detected', `Array contains: ${Array.from(cats).sort().join(', ')}`, path);
          }
        }

        // Array-of-objects analysis (Step 5)
        let objCount = 0;
        const objs = [];
        for (let i = 0; i < value.length; i++) {
          const el = value[i];
          if (el !== null && typeof el === 'object' && !Array.isArray(el)) {
            objCount++;
            objs.push(el);
          }
        }

        if (value.length > 0 && objCount > 0 && (objCount / value.length) >= ARRAY_OF_OBJECTS_RATIO) {
          const union = new Set();
          for (const o of objs) for (const k of Object.keys(o)) union.add(k);
          const keys = Array.from(union).sort();
          const base = pathToString(path);

          for (const k of keys) {
            // Missing key
            let missing = 0;
            for (const o of objs) if (!Object.prototype.hasOwnProperty.call(o, k)) missing++;
            const missingRate = missing / objs.length;
            if (missingRate >= MISSING_KEY_THRESHOLD) {
              emit('WARN', 'Inconsistent keys', `Key "${k}" missing in ${Math.round(missingRate * 100)}% of objects`, `${base}[*].${k}`);
            }

            // Null-heavy (where present)
            let present = 0, nulls = 0;
            for (const o of objs) {
              if (Object.prototype.hasOwnProperty.call(o, k)) {
                present++;
                if (o[k] === null) nulls++;
              }
            }
            if (present > 0) {
              const nullRate = nulls / present;
              if (nullRate >= NULL_HEAVY_THRESHOLD) {
                emit('WARN', 'Null-heavy field', `Key "${k}" is null in ${Math.round(nullRate * 100)}% of objects (where present)`, `${base}[*].${k}`);
              }
            }
          }
        }

        // Traverse array children
        for (let i = value.length - 1; i >= 0; i--) {
          stack.push({ value: value[i], path: path.concat({ type: 'array', index: i }) });
        }
      } else {
        const keys = Object.keys(value).sort();

        // Empty object
        if (keys.length === 0) {
          emit('INFO', 'Empty object', 'Empty objects often indicate missing data', path);
        }

        // Traverse object children (sorted keys for determinism)
        for (let i = keys.length - 1; i >= 0; i--) {
          const k = keys[i];
          stack.push({ value: value[k], path: path.concat({ type: 'object', key: k }) });
        }
      }
    }

    // Deep nesting
    if (stats.depth > DEPTH_WARN_THRESHOLD) {
      emit('WARN', 'Deep nesting', `Max depth is ${stats.depth} (hard to work with; consider flattening)`, '$');
    }

    // Deterministic sort
    const rank = { RISK: 0, WARN: 1, INFO: 2 };
    warnings.sort((a, b) => {
      const ra = rank[a.severity] ?? 9;
      const rb = rank[b.severity] ?? 9;
      if (ra !== rb) return ra - rb;
      const pa = a.path || '';
      const pb = b.path || '';
      if (pa < pb) return -1;
      if (pa > pb) return 1;
      return (a.title || '').localeCompare(b.title || '');
    });

    return warnings;
  }

  function updateWarnings(warnings) {
    warningsCount.textContent = `(${warnings.length})`;

    if (warnings.length === 0) {
      warningsList.innerHTML = '<p class="empty-state">No warnings found</p>';
      return;
    }

    warningsList.innerHTML = warnings.map(w => `
      <div class="warning-item">
        <div class="warning-header">
          <span class="severity-badge ${w.severity.toLowerCase()}">${w.severity}</span>
          <span class="warning-message">${w.title}</span>
        </div>
        <div class="warning-details">${w.message}</div>
        <div class="warning-details">${w.path}</div>
      </div>
    `).join('');
  }

  function updateResults() {
    const text = jsonInput.value.trim();

    if (!text) {
      setStatus('EMPTY');
      hideError();
      updateStats(0, 0, 0, 0);
      updateWarnings([]);
      return;
    }

    try {
      const parsed = JSON.parse(text);
      const stats = computeStatsOnly(parsed);
      const warnings = analyzeWarnings(parsed, stats);

      hideError();
      updateStats(stats.keys, stats.depth, stats.arrays, stats.objects);
      updateWarnings(warnings);

      setStatus(warnings.length ? 'ISSUES' : 'SANE');
    } catch (err) {
      setStatus('INVALID');
      showError(err.message);
      updateStats(0, 0, 0, 0);
      updateWarnings([]);
    }
  }

  // Events
  jsonInput.addEventListener('input', () => {
  updateLineNumbers();        // instant
  updateResultsDebounced();   // debounced
});

  jsonInput.addEventListener('scroll', () => {
    lineNumbers.scrollTop = jsonInput.scrollTop;
  });

  if (sampleBtn) {
    sampleBtn.addEventListener('click', () => {
      jsonInput.value = SAMPLE_JSON;
      updateLineNumbers();
      updateResults();
      jsonInput.focus();
    });
  }

  // Init
  updateLineNumbers();
  updateResults();
});
