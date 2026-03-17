// Intercept console methods and forward messages to the extension
(function () {
  const METHODS = ['log', 'warn', 'error', 'info', 'debug'];
  const originals = {};

  function formatArg(arg) {
    if (arg === null) return 'null';
    if (arg === undefined) return 'undefined';
    if (typeof arg === 'string') return arg;
    if (typeof arg === 'number' || typeof arg === 'boolean') return String(arg);
    if (arg instanceof Error) return `${arg.name}: ${arg.message}`;
    if (typeof arg === 'symbol') return arg.toString();
    if (typeof arg === 'function') return `function ${arg.name || 'anonymous'}()`;
    try {
      return JSON.stringify(arg, null, 2);
    } catch {
      return String(arg);
    }
  }

  function formatArgs(args) {
    if (args.length === 0) return '';

    // Handle printf-style formatting (console.log("Hello %s", name))
    if (typeof args[0] === 'string' && args.length > 1) {
      let idx = 1;
      const formatted = args[0].replace(/%[sdifoc%]/g, (match) => {
        if (match === '%%') return '%';
        if (idx >= args.length) return match;
        const val = args[idx++];
        switch (match) {
          case '%s': return String(val);
          case '%d':
          case '%i': return parseInt(val, 10);
          case '%f': return parseFloat(val);
          case '%o':
          case '%c': return formatArg(val);
          default: return match;
        }
      });
      // Append any remaining args
      const rest = args.slice(idx).map(formatArg);
      return [formatted, ...rest].join(' ');
    }

    return args.map(formatArg).join(' ');
  }

  METHODS.forEach((method) => {
    originals[method] = console[method];

    console[method] = function (...args) {
      // Call original so it still appears in DevTools
      originals[method].apply(console, args);

      // Send the formatted message (no stack trace) to the extension
      try {
        window.postMessage(
          {
            source: 'console-copy-ext',
            level: method,
            text: formatArgs(args),
            timestamp: Date.now(),
          },
          '*'
        );
      } catch {
        // Silently ignore messaging errors
      }
    };
  });
})();
