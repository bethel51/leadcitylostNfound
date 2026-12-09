/* =====================================================
   LCU FindMe — Official A4 PDF & MS Word History Exporter
   Zero raw CSV/code dumps; produces clean A4 PDF or Word .doc
   ===================================================== */

(function (global) {
  'use strict';

  const A4_W = 595.28;
  const A4_H = 841.89;
  const MARGIN_X = 36;
  const CONTENT_W = A4_W - MARGIN_X * 2;

  function escHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function safePdfAscii(str) {
    // Standard PDF Helvetica WinAnsi safe string
    const cleaned = String(str === null || str === undefined ? '' : str)
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return cleaned
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  }

  function formatDisplayDate(dateStr) {
    if (!dateStr) return 'N/A';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function wrapLines(text, maxChars) {
    const clean = String(text || '').replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) return ['-'];
    const words = clean.split(' ');
    const lines = [];
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word.length > maxChars ? word.slice(0, maxChars - 1) + '.' : word;
      } else if ((current + ' ' + word).length <= maxChars) {
        current += ' ' + word;
      } else {
        lines.push(current);
        current = word.length > maxChars ? word.slice(0, maxChars - 1) + '.' : word;
      }
      if (lines.length >= 3) break;
    }
    if (current && lines.length < 3) lines.push(current);
    return lines.length ? lines : ['-'];
  }

  async function loadLogoAssets() {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const size = 140;
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, size, size);
          ctx.drawImage(img, 4, 4, size - 8, size - 8);
          const jpgDataUrl = canvas.toDataURL('image/jpeg', 0.92);
          const pngDataUrl = canvas.toDataURL('image/png');
          const b64 = jpgDataUrl.split(',')[1];
          const bin = atob(b64);
          const jpgBytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) jpgBytes[i] = bin.charCodeAt(i);
          resolve({ jpgBytes, jpgW: size, jpgH: size, pngDataUrl });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = 'logo.png?v=2';
      setTimeout(() => resolve(null), 1500);
    });
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  // Assemble multi-object PDF 1.4 binary cleanly with exact byte offsets
  function compilePdfDocument(pageStreams, logoImg) {
    const encoder = new TextEncoder();
    const chunks = [];
    let byteLen = 0;
    const offsets = [0]; // obj 0 is free

    const pushBytes = (u8) => {
      chunks.push(u8);
      byteLen += u8.length;
    };
    const pushStr = (s) => pushBytes(encoder.encode(s));

    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

    const startObj = (id) => {
      offsets[id] = byteLen;
      pushStr(`${id} 0 obj\n`);
    };

    // Object ID allocation:
    // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold, [5: Logo Image if present]
    const hasLogo = Boolean(logoImg && logoImg.jpgBytes && logoImg.jpgBytes.length > 0);
    const fontRegId = 3;
    const fontBoldId = 4;
    const logoObjId = hasLogo ? 5 : null;
    const firstPageObjId = hasLogo ? 6 : 5;

    const pageObjIds = [];
    for (let i = 0; i < pageStreams.length; i++) {
      pageObjIds.push(firstPageObjId + i * 2);
    }

    // 1. Catalog
    startObj(1);
    pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    // 2. Pages
    startObj(2);
    pushStr(`<< /Type /Pages /Kids [${pageObjIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`);

    // 3 & 4. Fonts
    startObj(fontRegId);
    pushStr('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n');

    startObj(fontBoldId);
    pushStr('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n');

    // 5. Optional JPEG Logo Image XObject
    if (hasLogo) {
      startObj(logoObjId);
      pushStr(`<< /Type /XObject /Subtype /Image /Width ${logoImg.jpgW} /Height ${logoImg.jpgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logoImg.jpgBytes.length} >>\nstream\n`);
      pushBytes(logoImg.jpgBytes);
      pushStr('\nendstream\nendobj\n');
    }

    const xobjDict = hasLogo ? ` /XObject << /Im1 ${logoObjId} 0 R >>` : '';
    const resourceRef = `<< /Font << /F1 ${fontRegId} 0 R /F2 ${fontBoldId} 0 R >>${xobjDict} >>`;

    // Page & Content objects
    pageStreams.forEach((streamStr, idx) => {
      const pageId = firstPageObjId + idx * 2;
      const contentId = pageId + 1;
      const streamBytes = encoder.encode(streamStr);

      startObj(pageId);
      pushStr(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_W} ${A4_H}] /Resources ${resourceRef} /Contents ${contentId} 0 R >>\nendobj\n`);

      startObj(contentId);
      pushStr(`<< /Length ${streamBytes.length} >>\nstream\n`);
      pushBytes(streamBytes);
      pushStr('\nendstream\nendobj\n');
    });

    const xrefOffset = byteLen;
    const totalObjs = offsets.length;
    pushStr(`xref\n0 ${totalObjs}\n`);
    pushStr('0000000000 65535 f \n');
    for (let id = 1; id < totalObjs; id++) {
      pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
    }
    pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

    const merged = new Uint8Array(byteLen);
    let cursor = 0;
    for (const c of chunks) {
      merged.set(c, cursor);
      cursor += c.length;
    }
    return merged;
  }

  async function downloadA4PDF({ items, user, portal = 'student' }) {
    const list = Array.isArray(items) ? items : [];
    const u = user || {};
    const isStaff = portal === 'staff' || u.role === 'staff';
    const userName = u.name || (isStaff ? 'LCU Staff Member' : 'LCU Student');
    const userId = u.matricNumber || u.matric || u.email || 'N/A';
    const userDept = [u.department, u.faculty].filter(v => v && v !== 'N/A').join(' / ') || (isStaff ? 'Staff & Faculty' : 'Student');
    const userEmail = u.email || 'N/A';
    const now = new Date();
    const generatedStr = `${now.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })} ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

    const logoImg = await loadLogoAssets();

    // Column geometry summing cleanly to CONTENT_W (523.28 pt)
    const cols = [
      { label: '#', x: MARGIN_X, w: 24 },
      { label: 'REF', x: MARGIN_X + 24, w: 56 },
      { label: 'ITEM & CATEGORY', x: MARGIN_X + 80, w: 158 },
      { label: 'TYPE', x: MARGIN_X + 238, w: 46 },
      { label: 'LOCATION', x: MARGIN_X + 284, w: 108 },
      { label: 'DATE', x: MARGIN_X + 392, w: 72 },
      { label: 'STATUS', x: MARGIN_X + 464, w: 59 }
    ];

    const pageStreams = [];
    let cmds = [];

    const pdfY = (topY) => (A4_H - topY).toFixed(2);
    const drawRect = (x, topY, w, h, fillRgb, strokeRgb = null) => {
      const yBottom = A4_H - topY - h;
      if (fillRgb) cmds.push(`${fillRgb} rg`);
      if (strokeRgb) cmds.push(`${strokeRgb} RG 0.7 w`);
      cmds.push(`${x.toFixed(2)} ${yBottom.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${fillRgb && strokeRgb ? 'B' : (fillRgb ? 'f' : 'S')}`);
    };
    const drawText = (str, x, topY, size, bold = false, rgb = '0.06 0.09 0.16') => {
      cmds.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${rgb} rg 1 0 0 1 ${x.toFixed(2)} ${pdfY(topY)} Tm (${safePdfAscii(str)}) Tj ET`);
    };

    const drawPageHeader = (pageNum, isFirst) => {
      // Top executive accent bars
      drawRect(0, 0, A4_W, 8, '0.10 0.34 0.86');
      drawRect(0, 8, A4_W, 2.5, '0.83 0.69 0.22');

      if (logoImg) {
        const logoTop = 24;
        const logoSize = 42;
        cmds.push(`q ${logoSize} 0 0 ${logoSize} ${MARGIN_X} ${(A4_H - logoTop - logoSize).toFixed(2)} cm /Im1 Do Q`);
      }
      const titleX = logoImg ? MARGIN_X + 52 : MARGIN_X;
      drawText('LEAD CITY UNIVERSITY', titleX, 41, 15, true, '0.06 0.20 0.56');
      drawText(isStaff ? 'LCU FindMe - Official Staff Report History (A4)' : 'LCU FindMe - Official Student Report History (A4)', titleX, 57, 9.5, false, '0.39 0.45 0.55');

      // Right document badge
      drawRect(A4_W - MARGIN_X - 138, 28, 138, 34, '0.94 0.96 1.00', '0.75 0.85 0.98');
      drawText('DOCUMENT RECORD', A4_W - MARGIN_X - 128, 41, 7, true, '0.39 0.45 0.55');
      drawText(isStaff ? 'STAFF PORTAL' : 'STUDENT PORTAL', A4_W - MARGIN_X - 128, 54, 9.5, true, '0.10 0.34 0.86');

      if (!isFirst) {
        drawText(`Continued Report History - ${userName}`, MARGIN_X, 86, 10, true, '0.10 0.34 0.86');
        return 98;
      }

      // Credential Metadata Box
      const boxTop = 82;
      const boxH = 74;
      drawRect(MARGIN_X, boxTop, CONTENT_W, boxH, '0.97 0.98 0.99', '0.88 0.91 0.94');
      drawText(isStaff ? 'STAFF MEMBER' : 'STUDENT NAME', MARGIN_X + 12, boxTop + 16, 7, true, '0.39 0.45 0.55');
      drawText(userName.slice(0, 36), MARGIN_X + 12, boxTop + 29, 9.5, true, '0.06 0.09 0.16');

      drawText(isStaff ? 'STAFF ID / EMAIL' : 'MATRIC NUMBER', MARGIN_X + 275, boxTop + 16, 7, true, '0.39 0.45 0.55');
      drawText(String(userId).toUpperCase().slice(0, 34), MARGIN_X + 275, boxTop + 29, 9.5, true, '0.06 0.09 0.16');

      drawText('DEPARTMENT / UNIT', MARGIN_X + 12, boxTop + 48, 7, true, '0.39 0.45 0.55');
      drawText(userDept.slice(0, 38), MARGIN_X + 12, boxTop + 61, 9, false, '0.15 0.21 0.30');

      drawText('GENERATED & TOTAL', MARGIN_X + 275, boxTop + 48, 7, true, '0.39 0.45 0.55');
      drawText(`${generatedStr}  (${list.length} report${list.length === 1 ? '' : 's'})`, MARGIN_X + 275, boxTop + 61, 9, false, '0.15 0.21 0.30');

      drawText(`Submitted Reports Ledger (${list.length})`, MARGIN_X, 178, 11, true, '0.06 0.20 0.56');
      return 190;
    };

    const drawTableHeader = (yTop) => {
      drawRect(MARGIN_X, yTop, CONTENT_W, 24, '0.10 0.34 0.86');
      cols.forEach(c => {
        drawText(c.label, c.x + 5, yTop + 15, 7.5, true, '1 1 1');
      });
      return yTop + 24;
    };

    const drawFooter = (pageNum, totalPages) => {
      const fTop = A4_H - 42;
      drawRect(MARGIN_X, fTop, CONTENT_W, 0.8, '0.88 0.91 0.94');
      drawText('SAT Office Custody: Sports Complex, close to Senate Building  |  WhatsApp: 09037273454  |  LCU FindMe', MARGIN_X, fTop + 16, 7.5, false, '0.45 0.50 0.58');
      drawText(`Page ${pageNum} of ${totalPages}`, A4_W - MARGIN_X - 54, fTop + 16, 7.5, true, '0.39 0.45 0.55');
    };

    // Paginate rows cleanly
    const pagesMeta = [];
    let currentY = drawPageHeader(1, true);
    currentY = drawTableHeader(currentY);
    const maxBottomY = A4_H - 64;

    list.forEach((item, idx) => {
      const titleLines = wrapLines(item.title || 'Untitled', 28);
      const catLine = `Category: ${item.category || 'other'}`;
      const locLines = wrapLines(item.location || 'Campus', 20);
      const lineCount = Math.max(titleLines.length + 1, locLines.length);
      const rowH = Math.max(30, lineCount * 11 + 12);

      if (currentY + rowH > maxBottomY) {
        pagesMeta.push(cmds);
        cmds = [];
        currentY = drawPageHeader(pagesMeta.length + 1, false);
        currentY = drawTableHeader(currentY);
      }

      const bg = idx % 2 === 1 ? '0.97 0.98 1.00' : '1 1 1';
      drawRect(MARGIN_X, currentY, CONTENT_W, rowH, bg, '0.90 0.92 0.95');

      const refCode = `#${String(item._id || item.id || 'LCUREP').slice(-6).toUpperCase()}`;
      const dateTxt = formatDisplayDate(item.date);
      const statusTxt = item.status === 'returned' ? 'Returned' : 'Active';
      const statusColor = item.status === 'returned' ? '0.02 0.59 0.41' : '0.85 0.47 0.02';

      drawText(String(idx + 1), cols[0].x + 5, currentY + 14, 8.5, false, '0.39 0.45 0.55');
      drawText(refCode, cols[1].x + 5, currentY + 14, 8, true, '0.10 0.34 0.86');

      titleLines.forEach((ln, li) => {
        drawText(ln, cols[2].x + 5, currentY + 13 + li * 10.5, 8.5, li === 0, '0.06 0.09 0.16');
      });
      drawText(catLine, cols[2].x + 5, currentY + 13 + titleLines.length * 10.5, 7, false, '0.45 0.50 0.58');

      drawText((item.type || 'found').toUpperCase(), cols[3].x + 5, currentY + 14, 7.5, true, item.type === 'found' ? '0.02 0.59 0.41' : '0.86 0.15 0.15');

      locLines.forEach((ln, li) => {
        drawText(ln, cols[4].x + 5, currentY + 13 + li * 10.5, 8, false, '0.20 0.25 0.33');
      });

      drawText(dateTxt, cols[5].x + 5, currentY + 14, 8, false, '0.20 0.25 0.33');
      drawText(statusTxt, cols[6].x + 5, currentY + 14, 8, true, statusColor);

      currentY += rowH;
    });

    pagesMeta.push(cmds);
    const totalPages = pagesMeta.length;
    pagesMeta.forEach((pageCmds, i) => {
      cmds = pageCmds;
      drawFooter(i + 1, totalPages);
      pageStreams.push(cmds.join('\n'));
    });

    const pdfBytes = compilePdfDocument(pageStreams, logoImg);
    const pdfBlob = new Blob([pdfBytes], { type: 'application/pdf' });
    const prefix = isStaff ? 'LCU_Staff_Report_History' : 'LCU_Student_Report_History';
    triggerBlobDownload(pdfBlob, `${prefix}_${now.toISOString().split('T')[0]}.pdf`);
  }

  async function downloadWordDoc({ items, user, portal = 'student' }) {
    const list = Array.isArray(items) ? items : [];
    const u = user || {};
    const isStaff = portal === 'staff' || u.role === 'staff';
    const userName = u.name || (isStaff ? 'LCU Staff Member' : 'LCU Student');
    const userId = u.matricNumber || u.matric || u.email || 'N/A';
    const userDept = [u.department, u.faculty].filter(v => v && v !== 'N/A').join(' / ') || (isStaff ? 'Staff & Faculty' : 'Student');
    const userEmail = u.email || 'N/A';
    const now = new Date();
    const generatedStr = `${now.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })} at ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

    const logoImg = await loadLogoAssets();
    const logoTag = logoImg && logoImg.pngDataUrl
      ? `<img src="${logoImg.pngDataUrl}" width="54" height="54" style="width:54px;height:54px;" alt="LCU Logo" />`
      : '';

    const rowsHtml = list.map((item, idx) => {
      const refCode = `#${String(item._id || item.id || 'LCUREP').slice(-6).toUpperCase()}`;
      const statusTxt = item.status === 'returned' ? 'Returned' : 'Active / Pending';
      const statusColor = item.status === 'returned' ? '#059669' : '#d97706';
      const typeColor = item.type === 'found' ? '#059669' : '#dc2626';
      return `
        <tr style="background:${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">
          <td style="border:1px solid #cbd5e1;padding:8px;font-size:10pt;">${idx + 1}</td>
          <td style="border:1px solid #cbd5e1;padding:8px;font-size:9.5pt;font-family:Consolas,monospace;color:#1a56db;font-weight:bold;">${escHtml(refCode)}</td>
          <td style="border:1px solid #cbd5e1;padding:8px;font-size:10pt;"><strong>${escHtml(item.title || 'Untitled')}</strong><br/><span style="color:#64748b;font-size:8.5pt;">Category: ${escHtml(item.category || 'Other')}</span></td>
          <td style="border:1px solid #cbd5e1;padding:8px;font-size:9.5pt;font-weight:bold;color:${typeColor};text-transform:uppercase;">${escHtml(item.type || 'found')}</td>
          <td style="border:1px solid #cbd5e1;padding:8px;font-size:10pt;">${escHtml(item.location || 'Campus')}</td>
          <td style="border:1px solid #cbd5e1;padding:8px;font-size:9.5pt;">${escHtml(formatDisplayDate(item.date))}${item.time ? `<br/><span style="color:#64748b;font-size:8.5pt;">${escHtml(item.time)}</span>` : ''}</td>
          <td style="border:1px solid #cbd5e1;padding:8px;font-size:9.5pt;font-weight:bold;color:${statusColor};">${statusTxt}</td>
        </tr>`;
    }).join('');

    const wordHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:w="urn:schemas-microsoft-com:office:word"
            xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8" />
        <title>LCU FindMe Report History</title>
        <!--[if gte mso 9]><xml>
          <w:WordDocument>
            <w:View>Print</w:View>
            <w:Zoom>100</w:Zoom>
          </w:WordDocument>
        </xml><![endif]-->
        <style>
          @page Section1 {
            size: 210mm 297mm;
            margin: 18mm 16mm 18mm 16mm;
          }
          div.Section1 { page: Section1; }
          body { font-family: Calibri, Arial, sans-serif; color: #0f172a; }
          table { border-collapse: collapse; width: 100%; }
        </style>
      </head>
      <body>
        <div class="Section1">
          <table style="border-bottom:3px solid #1a56db;margin-bottom:16px;padding-bottom:10px;">
            <tr>
              <td style="width:66px;vertical-align:middle;">${logoTag}</td>
              <td style="vertical-align:middle;">
                <div style="font-size:16pt;font-weight:bold;color:#1a56db;">LEAD CITY UNIVERSITY</div>
                <div style="font-size:10pt;color:#475569;">${isStaff ? 'LCU FindMe — Official Staff &amp; Faculty Report History' : 'LCU FindMe — Official Student Report History'}</div>
              </td>
              <td style="text-align:right;vertical-align:middle;">
                <div style="font-size:8pt;color:#64748b;font-weight:bold;">A4 VERIFIED RECORD</div>
                <div style="font-size:10pt;font-weight:bold;color:#1a56db;">${isStaff ? 'STAFF PORTAL' : 'STUDENT PORTAL'}</div>
              </td>
            </tr>
          </table>

          <table style="background:#f8fafc;border:1px solid #cbd5e1;margin-bottom:18px;">
            <tr>
              <td style="padding:10px;border:1px solid #e2e8f0;width:50%;">
                <div style="font-size:8pt;color:#64748b;font-weight:bold;">${isStaff ? 'STAFF MEMBER' : 'STUDENT NAME'}</div>
                <div style="font-size:10.5pt;font-weight:bold;">${escHtml(userName)}</div>
              </td>
              <td style="padding:10px;border:1px solid #e2e8f0;width:50%;">
                <div style="font-size:8pt;color:#64748b;font-weight:bold;">${isStaff ? 'STAFF ID' : 'MATRIC NUMBER'}</div>
                <div style="font-size:10.5pt;font-weight:bold;">${escHtml(String(userId).toUpperCase())}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:10px;border:1px solid #e2e8f0;">
                <div style="font-size:8pt;color:#64748b;font-weight:bold;">DEPARTMENT / FACULTY</div>
                <div style="font-size:10pt;">${escHtml(userDept)}</div>
              </td>
              <td style="padding:10px;border:1px solid #e2e8f0;">
                <div style="font-size:8pt;color:#64748b;font-weight:bold;">EMAIL &amp; GENERATED DATE</div>
                <div style="font-size:9.5pt;">${escHtml(userEmail)}<br/>${escHtml(generatedStr)}</div>
              </td>
            </tr>
          </table>

          <h3 style="color:#1a56db;font-size:12pt;margin:0 0 8px;">Submitted Reports (${list.length})</h3>
          <table>
            <thead>
              <tr style="background:#1a56db;color:#ffffff;">
                <th style="border:1px solid #1a56db;padding:8px;font-size:9pt;text-align:left;">#</th>
                <th style="border:1px solid #1a56db;padding:8px;font-size:9pt;text-align:left;">Ref</th>
                <th style="border:1px solid #1a56db;padding:8px;font-size:9pt;text-align:left;">Item &amp; Category</th>
                <th style="border:1px solid #1a56db;padding:8px;font-size:9pt;text-align:left;">Type</th>
                <th style="border:1px solid #1a56db;padding:8px;font-size:9pt;text-align:left;">Location</th>
                <th style="border:1px solid #1a56db;padding:8px;font-size:9pt;text-align:left;">Date &amp; Time</th>
                <th style="border:1px solid #1a56db;padding:8px;font-size:9pt;text-align:left;">Status</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>

          <p style="margin-top:22px;padding-top:10px;border-top:1px solid #cbd5e1;font-size:8.5pt;color:#64748b;text-align:center;">
            Official LCU FindMe Record &bull; SAT Office Location: Sports Complex, close to the Senate Building &bull; WhatsApp: 09037273454
          </p>
        </div>
      </body>
      </html>`;

    const blob = new Blob(['\ufeff', wordHtml], { type: 'application/msword;charset=utf-8' });
    const prefix = isStaff ? 'LCU_Staff_Report_History' : 'LCU_Student_Report_History';
    triggerBlobDownload(blob, `${prefix}_${now.toISOString().split('T')[0]}.doc`);
  }

  global.LCUHistoryExport = {
    downloadA4PDF,
    downloadWordDoc
  };
})(window);
