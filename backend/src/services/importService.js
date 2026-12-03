const { parse } = require('csv-parse/sync');
const ExcelJS = require('exceljs');

const FIELD_ALIASES = {
  name: ['name', 'full name', 'fullname', 'contact', 'contact name', 'lead name', 'person'],
  email: ['email', 'email address', 'e-mail', 'work email', 'mail'],
  phone: ['phone', 'phone number', 'telephone', 'mobile', 'tel'],
  company: ['company', 'company name', 'organization', 'org', 'account', 'business'],
  source: ['source', 'lead source', 'channel', 'origin'],
  industry: ['industry', 'sector', 'vertical'],
  notes: ['notes', 'note', 'comments', 'comment', 'description', 'brief'],
  priority: ['priority', 'urgency', 'importance'],
  status: ['status', 'stage', 'lead status'],
  dealValue: ['dealvalue', 'deal value', 'value', 'arr', 'amount', 'revenue', 'estimated value'],
};

function autoMapColumns(headers) {
  const mapping = {};
  for (const h of headers) {
    const clean = String(h || '').trim().toLowerCase().replace(/[_-]+/g, ' ');
    for (const [targetField, aliases] of Object.entries(FIELD_ALIASES)) {
      if (aliases.includes(clean) && !Object.values(mapping).includes(targetField)) {
        mapping[h] = targetField;
        break;
      }
    }
  }
  return mapping;
}

async function parseUploadedTabularFile(buffer, originalName) {
  const lower = (originalName || '').toLowerCase();
  if (lower.endsWith('.csv')) {
    const records = parse(buffer.toString('utf8'), {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
    });
    const headers = records.length > 0 ? Object.keys(records[0]) : [];
    return { headers, rows: records };
  }

  if (lower.endsWith('.xlsx')) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);
    const sheet = wb.worksheets[0];
    if (!sheet) return { headers: [], rows: [] };

    const headers = [];
    const headerRow = sheet.getRow(1);
    headerRow.eachCell((cell, colNumber) => {
      headers[colNumber - 1] = String(cell.text || cell.value || `Column${colNumber}`).trim();
    });

    const rows = [];
    sheet.eachRow((row, rowNum) => {
      if (rowNum === 1) return;
      const obj = {};
      let hasData = false;
      headers.forEach((h, idx) => {
        if (!h) return;
        const cell = row.getCell(idx + 1);
        let val = cell.text || (cell.value && typeof cell.value === 'object' && cell.value.text ? cell.value.text : cell.value);
        if (val === null || val === undefined) val = '';
        val = String(val).trim();
        if (val) hasData = true;
        obj[h] = val;
      });
      if (hasData) rows.push(obj);
    });
    return { headers: headers.filter(Boolean), rows };
  }

  throw new Error('Unsupported file format. Please upload a .csv or .xlsx file.');
}

function normalizeStatus(raw) {
  const v = String(raw || '').trim().toUpperCase();
  const map = {
    NEW: 'NEW',
    DISCOVERY: 'NEW',
    CONTACTED: 'CONTACTED',
    INTERESTED: 'INTERESTED',
    PROPOSAL: 'INTERESTED',
    QUALIFIED: 'QUALIFIED',
    CONVERTED: 'CONVERTED',
    WON: 'CONVERTED',
    LOST: 'LOST',
  };
  return map[v] || 'NEW';
}

function normalizePriority(raw) {
  const v = String(raw || '').trim().toUpperCase();
  if (['HIGH', 'H', 'URGENT', 'CRITICAL'].includes(v)) return 'HIGH';
  if (['LOW', 'L'].includes(v)) return 'LOW';
  return 'MEDIUM';
}

function validateAndMapRow(rawRow, mapping) {
  const mapped = {
    name: '',
    email: '',
    phone: '',
    company: '',
    source: 'CSV Import',
    industry: 'Technology',
    notes: '',
    priority: 'MEDIUM',
    status: 'NEW',
    dealValue: 0,
  };

  for (const [srcHeader, targetField] of Object.entries(mapping)) {
    if (!targetField || targetField === 'ignore') continue;
    const val = rawRow[srcHeader];
    if (val === undefined || val === null) continue;
    const str = String(val).trim();
    if (!str) continue;
    if (targetField === 'dealValue') {
      const cleaned = Number(str.replace(/[^0-9.-]/g, ''));
      mapped.dealValue = Number.isFinite(cleaned) && cleaned >= 0 ? cleaned : NaN;
    } else if (targetField === 'status') {
      mapped.status = normalizeStatus(str);
    } else if (targetField === 'priority') {
      mapped.priority = normalizePriority(str);
    } else {
      mapped[targetField] = str;
    }
  }

  const errors = [];
  if (!mapped.name) errors.push('Missing contact name');
  if (!mapped.company) errors.push('Missing company name');
  if (mapped.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mapped.email)) {
    errors.push(`Invalid email format (${mapped.email})`);
  }
  if (Number.isNaN(mapped.dealValue)) {
    errors.push('Invalid deal value');
    mapped.dealValue = 0;
  }

  return { mapped, errors };
}

module.exports = {
  autoMapColumns,
  parseUploadedTabularFile,
  validateAndMapRow,
};
