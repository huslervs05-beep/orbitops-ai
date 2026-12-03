function nextCode(prefix, existingCodes = [], start = 1001, step = 1) {
  let maxNum = start - step;
  for (const code of existingCodes) {
    if (typeof code !== 'string') continue;
    const parts = code.split('-');
    const n = Number.parseInt(parts[1], 10);
    if (Number.isFinite(n) && n > maxNum) {
      maxNum = n;
    }
  }
  return `${prefix}-${maxNum + step}`;
}

module.exports = { nextCode };
