// Multi-Garak Geori (거리/가락) Presets from pilbong.co.kr (임실필봉농악보존회), Excel Parser & Note Timeline Builder

const GARAK_LIB = {
  어름: {
    bpm: 120,
    tracks: {
      kkwaenggwari: ['개', '갱', '', '갱', '', '갱', '', '갱', '', '갱', '', ''],
      janggu:       ['더', '덩', '', '덩', '', '덩', '', '덩', '', '덩', '', ''],
      jing:         ['징', '', '', '', '', '', '', '', '', '', '', ''],
      buk:          ['둥', '둥', '', '둥', '', '둥', '', '둥', '', '둥', '', ''],
    }
  },
  휘모리: {
    bpm: 145,
    tracks: {
      kkwaenggwari: ['갠', '', '지', '갠', '', '지', '갠', '', '개', '웃', '개', ''],
      janggu:       ['덩', '', '기', '덩', '', '기', '덩', '', '따', '궁', '따', ''],
      jing:         ['징', '', '', '', '', '', '', '', '', '', '', ''],
      buk:          ['둥', '', '', '둥', '', '', '둥', '', '', '', '', ''],
    }
  },
  된삼채: {
    bpm: 120,
    tracks: {
      kkwaenggwari: ['개갱', '', '', '갠', '', '지', '갠', '', '지', '갠', '', '지'],
      janggu:       ['덩', '', '따', '궁', '', '따', '궁', '', '기덕', '궁', '', ''],
      jing:         ['징', '', '', '', '', '', '', '', '', '', '', ''],
      buk:          ['둥', '', '', '둥', '', '', '', '', '', '', '', ''],
    }
  },
  외마치질굿: {
    bpm: 115,
    tracks: {
      kkwaenggwari: ['갱', '갱', '', '갠', '', '개', '갠', '', '지갱', '갱', '', '개'],
      janggu:       ['덩', '덩', '', '덩', '', '따', '덩', '', '기덕', '궁', '', '따'],
      jing:         ['징', '', '', '', '', '', '', '', '', '', '', ''],
      buk:          ['둥', '둥', '', '둥', '', '', '둥', '', '', '', '', ''],
    }
  },
  질굿이음새: {
    bpm: 125,
    tracks: {
      kkwaenggwari: ['개', '개', '개', '갠', '', '지', '갠', '', '지', '갠', '', '지'],
      janggu:       ['덩', '', '', '덩', '', '', '덩', '', '따', '궁', '', ''],
      jing:         ['징', '', '', '', '', '', '', '', '', '', '', ''],
      buk:          ['둥', '', '', '둥', '', '', '둥', '', '', '', '', ''],
    }
  },
  진다드래기: {
    bpm: 110,
    tracks: {
      kkwaenggwari: ['갱', '', '', '갱', '', '', '갱', '', '', '갱', '', ''],
      janggu:       ['덩', '', '', '덩', '', '따', '궁', '', '따', '궁', '', ''],
      jing:         ['징', '', '', '', '', '', '', '', '', '', '', ''],
      buk:          ['둥', '', '', '둥', '', '', '', '', '', '', '', ''],
    }
  },
  호허굿본가락: {
    bpm: 65,
    tracks: {
      kkwaenggwari: ['갱', '', '갱', '', '개', '개', '', '갠', '', '', '개', ''],
      janggu:       ['덩', '', '덩', '', '따', '궁', '덩', '', '따', '궁', '', ''],
      jing:         ['징', '', '', '', '', '', '', '', '', '', '', ''],
      buk:          ['둥', '', '둥', '', '', '', '둥', '', '', '', '', ''],
    }
  },
  되드래미호허굿: {
    bpm: 65,
    tracks: {
      kkwaenggwari: ['개', '갱', '', '개', '갱', '갱', '', '갱', '', '', '', ''],
      janggu:       ['더', '덩', '', '더', '덩', '덩', '', '덩', '', '', '', ''],
      jing:         ['징', '', '', '', '', '', '', '', '', '', '', ''],
      buk:          ['둥', '', '', '둥', '', '둥', '', '둥', '', '', '', ''],
    }
  },
  자진호허굿: {
    bpm: 120,
    tracks: {
      kkwaenggwari: ['갠', '', '지갱', '개', '갠', '지', '개', '갱', '', '갱', '', ''],
      janggu:       ['덩', '', '기덕', '궁', '따', '구', '궁', '따', '', '궁', '', ''],
      jing:         ['징', '', '', '', '', '', '', '', '', '', '', ''],
      buk:          ['둥', '', '', '둥', '', '', '둥', '', '', '', '', ''],
    }
  },
  느린풍류굿: {
    bpm: 72,
    tracks: {
      kkwaenggwari: ['갱', '갱', '', '갱', '갱', '갱', '갠', '지', '갱', '갱', '', '개'],
      janggu:       ['덩', '덩', '', '궁', '따', '궁', '덩', '기덕', '궁', '', '따', ''],
      jing:         ['징', '', '', '징', '', '', '징', '', '', '', '', ''],
      buk:          ['둥', '', '', '둥', '', '', '둥', '', '', '', '', ''],
    }
  },
  반풍류굿: {
    bpm: 112,
    tracks: {
      kkwaenggwari: ['개', '갱', '', '개', '갱', '지', '갠', '지', '갱', '개', '갱', ''],
      janggu:       ['더', '덩', '', '더', '덩', '', '덩', '기덕', '궁', '따', '', ''],
      jing:         ['징', '', '', '', '', '', '', '', '', '', '', ''],
      buk:          ['둥', '', '', '둥', '', '', '둥', '', '', '', '', ''],
    }
  },
  열두마치: {
    bpm: 66,
    tracks: {
      kkwaenggwari: ['갱', '', '개', '갱', '', '', '갱', '', '개', '갱', '', ''],
      janggu:       ['덩', '', '따', '궁', '', '', '덩', '', '따', '궁', '', ''],
      jing:         ['징', '', '', '', '', '', '', '', '', '', '', ''],
      buk:          ['둥', '', '', '', '', '', '둥', '', '', '', '', ''],
    }
  },
  갠지갱: {
    bpm: 130,
    tracks: {
      kkwaenggwari: ['갠', '', '개', '개', '갱', '', '갠', '', '개', '개', '갱', ''],
      janggu:       ['덩', '', '더', '궁', '따', '', '덩', '', '더', '궁', '따', ''],
      jing:         ['징', '', '', '', '', '', '', '', '', '', '', ''],
      buk:          ['둥', '', '', '', '', '', '둥', '', '', '', '', ''],
    }
  },
  맺이: {
    bpm: 130,
    tracks: {
      kkwaenggwari: ['갠', '', '지', '갱', '개', '갠', '지', '개', '갱', '', '갱', ''],
      janggu:       ['덩', '', '기덕', '궁', '따', '', '구궁', '따', '궁', '', '', ''],
      jing:         ['징', '', '', '', '', '', '', '', '', '', '', ''],
      buk:          ['둥', '', '', '둥', '', '', '둥', '', '', '', '', ''],
    }
  }
};

function makeSec(garakName, repeat, bpmOverride = null) {
  const g = GARAK_LIB[garakName];
  return {
    garakName,
    bpm: bpmOverride || g.bpm,
    repeat,
    tracks: g.tracks,
  };
}

window.DEFAULT_JANGDANS = [
  {
    id: 'pilbong-naeneungut',
    title: '내는 굿',
    difficulty: 'easy',
    sections: [
      makeSec('어름', 1),
      makeSec('휘모리', 2),
      makeSec('된삼채', 2),
      makeSec('갠지갱', 2),
      makeSec('맺이', 1),
      makeSec('휘모리', 2),
    ]
  },
  {
    id: 'pilbong-oemachi',
    title: '외마치 질굿',
    difficulty: 'easy',
    sections: [
      makeSec('외마치질굿', 3),
      makeSec('질굿이음새', 1),
      makeSec('갠지갱', 2),
      makeSec('맺이', 1),
      makeSec('휘모리', 2),
    ]
  },
  {
    id: 'pilbong-hoheo',
    title: '호허굿',
    difficulty: 'easy',
    sections: [
      makeSec('진다드래기', 2),
      makeSec('호허굿본가락', 2),
      makeSec('되드래미호허굿', 2),
      makeSec('자진호허굿', 2),
      makeSec('갠지갱', 2),
      makeSec('맺이', 1),
    ]
  },
  {
    id: 'pilbong-pungryu',
    title: '풍류굿',
    difficulty: 'easy',
    sections: [
      makeSec('휘모리', 1),
      makeSec('느린풍류굿', 2),
      makeSec('반풍류굿', 2),
      makeSec('갠지갱', 2),
      makeSec('맺이', 1),
      makeSec('휘모리', 2),
    ]
  },
  {
    id: 'pilbong-noraegut',
    title: '노래굿',
    difficulty: 'easy',
    sections: [
      makeSec('진다드래기', 2),
      makeSec('열두마치', 2),
      makeSec('반풍류굿', 2),
      makeSec('휘모리', 2),
    ]
  }
];

window.INSTRUMENT_META = {
  kkwaenggwari: { name: '꽹과리', emoji: '🔔', color: '#facc15', desc: '좌(갱) / 우(지) 두 칸 연주' },
  janggu:       { name: '장구',   emoji: '🥁', color: '#fb7185', desc: '좌(궁) / 우(따) · 동시 터치(덩)' },
  jing:         { name: '징',     emoji: '🟡', color: '#f59e0b', desc: '중심을 잡는 묵직한 한 방' },
  buk:          { name: '북',     emoji: '🪘', color: '#60a5fa', desc: '든든하게 울리는 저음' },
};

// Classify 꽹과리 구음 into 'gaeng' (left) or 'ji' (right)
window.classifyKkwaenggwariGueum = function(raw) {
  const g = String(raw || '').trim();
  if (g.includes('지') || g.includes('찌') || g.includes('짝')) return 'ji';
  return 'gaeng';
};

// Classify 장구 구음 into 'gung' (left), 'tta' (right), or 'both' (덩)
window.classifyJangguGueum = function(raw) {
  const g = String(raw || '').trim();
  if (!g) return 'both';
  if (g.includes('덩')) return 'both';
  if (g.includes('궁') || g.includes('쿵') || g === '구') return 'gung';
  if (g.includes('따') || g.includes('덕') || g.includes('기') || g.includes('더러') || g.includes('채')) return 'tta';
  return 'both';
};

// Build timestamped notes across all garak sections in a Geori
window.buildNoteTimeline = function(geori, instrument, difficultyOverride = null) {
  const difficulty = difficultyOverride || geori.difficulty || 'easy';
  const sections = geori.sections && geori.sections.length > 0
    ? geori.sections
    : [{ garakName: geori.title, bpm: geori.bpm || 120, repeat: geori.repeat || 4, tracks: geori.tracks }];

  const leadInMs = 2200;
  let currentTimeMs = leadInMs;
  const notes = [];
  const sectionTimings = [];
  let noteId = 1;

  sections.forEach((sec) => {
    const bpm = Number(sec.bpm) || 120;
    const repeat = Math.max(1, Number(sec.repeat) || 1);
    const rawTrack = (sec.tracks && sec.tracks[instrument]) || [];
    const maxTrackLen = Math.max(
      1,
      (sec.tracks?.kkwaenggwari?.length || 0),
      (sec.tracks?.janggu?.length || 0),
      (sec.tracks?.jing?.length || 0),
      (sec.tracks?.buk?.length || 0)
    );
    const cellMs = Math.max(185, Math.round(60000 / bpm / 2));
    const secStartMs = currentTimeMs;

    for (let r = 0; r < repeat; r++) {
      for (let i = 0; i < maxTrackLen; i++) {
        const gueum = String(rawTrack[i] || '').trim();
        const stepTimeMs = currentTimeMs;
        currentTimeMs += cellMs;

        if (!gueum) continue;
        if (instrument === 'kkwaenggwari' && gueum === '읏') continue;

        // Split '구궁' into two separate 'gung' notes ('구' + '궁')
        if (instrument === 'janggu' && gueum === '구궁') {
          const secLabel = `${sec.garakName} (${r + 1}/${repeat}회)`;
          notes.push({
            id: noteId++,
            timeMs: stepTimeMs,
            gueum: '구',
            lane: 'gung',
            sectionName: secLabel,
            hit: false,
          });
          notes.push({
            id: noteId++,
            timeMs: stepTimeMs + Math.round(cellMs / 2),
            gueum: '궁',
            lane: 'gung',
            sectionName: secLabel,
            hit: false,
          });
          continue;
        }

        let displayGueum = gueum;
        if (difficulty === 'easy' && (gueum.includes('더러러러') || gueum.includes('기덕'))) {
          displayGueum = '따';
        }

        let lane = 'single';
        if (instrument === 'kkwaenggwari') {
          lane = window.classifyKkwaenggwariGueum(displayGueum);
        } else if (instrument === 'janggu') {
          lane = window.classifyJangguGueum(displayGueum);
        }

        notes.push({
          id: noteId++,
          timeMs: stepTimeMs,
          gueum: displayGueum,
          lane, // 'single' | 'gaeng' | 'ji' | 'gung' | 'tta' | 'both'
          sectionName: `${sec.garakName} (${r + 1}/${repeat}회)`,
          hit: false,
        });
      }
    }

    sectionTimings.push({
      garakName: sec.garakName,
      bpm,
      repeat,
      cellMs,
      stepCount: maxTrackLen,
      startMs: secStartMs,
      endMs: currentTimeMs,
    });
  });

  const totalDurationMs = currentTimeMs + 1500;
  return { notes, sectionTimings, totalDurationMs, leadInMs };
};

// Helper: parse a single garak sheet into { bpm, repeat, tracks }
function parseGarakSheet(rows) {
  let bpm = 120;
  let repeat = 2;
  const tracks = { kkwaenggwari: [], janggu: [], jing: [], buk: [] };

  rows.forEach((row) => {
    if (!row || row.length === 0) return;
    const firstCell = String(row[0] || '').trim();
    const secondCell = String(row[1] || '').trim();

    if (firstCell.toUpperCase().includes('BPM') && secondCell) {
      const val = parseInt(secondCell, 10);
      if (!isNaN(val) && val > 20 && val < 300) bpm = val;
    } else if (firstCell.includes('반복') && secondCell) {
      const val = parseInt(secondCell, 10);
      if (!isNaN(val) && val >= 1 && val <= 50) repeat = val;
    } else if (firstCell.includes('꽹과리') || firstCell === '쇠') {
      tracks.kkwaenggwari = row.slice(1).map((c) => String(c || '').trim());
    } else if (firstCell.includes('장구')) {
      tracks.janggu = row.slice(1).map((c) => String(c || '').trim());
    } else if (firstCell.includes('징')) {
      tracks.jing = row.slice(1).map((c) => String(c || '').trim());
    } else if (firstCell.includes('북')) {
      tracks.buk = row.slice(1).map((c) => String(c || '').trim());
    }
  });

  const maxLen = Math.max(
    tracks.kkwaenggwari.length,
    tracks.janggu.length,
    tracks.jing.length,
    tracks.buk.length
  );
  if (maxLen === 0) return null;

  let lastNonEmpty = 0;
  for (let i = 0; i < maxLen; i++) {
    if (tracks.kkwaenggwari[i] || tracks.janggu[i] || tracks.jing[i] || tracks.buk[i]) {
      lastNonEmpty = i;
    }
  }
  const finalLen = lastNonEmpty + 1;
  Object.keys(tracks).forEach((k) => {
    const arr = tracks[k].slice(0, finalLen);
    while (arr.length < finalLen) arr.push('');
    tracks[k] = arr;
  });

  return { bpm, repeat, tracks };
}

// Parse uploaded Excel (.xlsx / .csv)
// Supports multi-garak "진행순서" sheet + individual garak sheets, or fallback single-sheet mode
window.parseJangdanExcel = function(arrayBuffer, fileName = '업로드 거리') {
  if (typeof XLSX === 'undefined') {
    throw new Error('엑셀 파서(SheetJS)가 로드되지 않았습니다.');
  }
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });

  // Check if there's a "진행순서" (order) sheet
  const orderSheetName = workbook.SheetNames.find(
    (n) => n.includes('진행순서') || n.includes('순서') || n.includes('거리구성')
  );

  if (orderSheetName) {
    const orderRows = XLSX.utils.sheet_to_json(workbook.Sheets[orderSheetName], { header: 1, defval: '' });
    let georiTitle = fileName.replace(/\.(xlsx|xls|csv)$/i, '');
    const sections = [];

    // Parse all garak sheets into a map
    const garakMap = {};
    workbook.SheetNames.forEach((sName) => {
      if (sName === orderSheetName) return;
      const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sName], { header: 1, defval: '' });
      const parsed = parseGarakSheet(rows);
      if (parsed) garakMap[sName.trim()] = parsed;
    });

    let inTable = false;
    orderRows.forEach((row) => {
      if (!row || row.length === 0) return;
      const c0 = String(row[0] || '').trim();
      const c1 = String(row[1] || '').trim();

      if (c0.includes('거리명') && c1) {
        georiTitle = c1;
      } else if (c0.includes('순서') && c1.includes('가락')) {
        inTable = true;
      } else if (inTable && c1) {
        const garakName = c1;
        const bpmVal = parseInt(row[2], 10);
        const repVal = parseInt(row[3], 10);
        const garakData = garakMap[garakName];
        if (garakData) {
          sections.push({
            garakName,
            bpm: !isNaN(bpmVal) && bpmVal > 20 ? bpmVal : garakData.bpm,
            repeat: !isNaN(repVal) && repVal >= 1 ? repVal : garakData.repeat,
            tracks: garakData.tracks,
          });
        }
      }
    });

    if (sections.length === 0) {
      throw new Error('진행순서 시트에서 유효한 가락 시트를 연결하지 못했습니다. 시트명을 확인해주세요.');
    }

    return [{
      id: `excel-geori-${Date.now()}`,
      title: georiTitle,
      difficulty: 'easy',
      sections,
      isCustom: true,
    }];
  }

  // Fallback: single garak sheets without 진행순서
  const parsedList = [];
  workbook.SheetNames.forEach((sheetName, idx) => {
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: '' });
    const parsed = parseGarakSheet(rows);
    if (!parsed) return;
    let title = sheetName;
    rows.forEach((r) => {
      if (String(r[0] || '').includes('장단명') && r[1]) title = String(r[1]).trim();
    });
    parsedList.push({
      id: `excel-${Date.now()}-${idx}`,
      title,
      difficulty: 'easy',
      sections: [{ garakName: title, bpm: parsed.bpm, repeat: parsed.repeat, tracks: parsed.tracks }],
      isCustom: true,
    });
  });

  if (parsedList.length === 0) {
    throw new Error('유효한 정간보 행(꽹과리, 장구, 징, 북)을 찾을 수 없습니다.');
  }
  return parsedList;
};

// Download sample Multi-Garak 정간보 Excel template for the selected Geori
window.downloadJangdanTemplate = function(targetGeori = null) {
  if (typeof XLSX === 'undefined') {
    alert('엑셀 라이브러리가 로드되지 않았습니다. 인터넷 연결을 확인해주세요.');
    return;
  }
  const wb = XLSX.utils.book_new();
  const sampleGeori = targetGeori || window.DEFAULT_JANGDANS[0];

  // Sheet 1: 진행순서
  const orderAoa = [
    ['거리명', sampleGeori.title],
    ['설명', '아래 순서대로 가락이 이어집니다. 가락(시트명)과 반복횟수를 자유롭게 수정하세요.'],
    [],
    ['순서', '가락(시트명)', 'BPM', '반복횟수'],
    ...sampleGeori.sections.map((sec, idx) => [
      idx + 1,
      sec.garakName.replace('(마무리)', ''),
      sec.bpm,
      sec.repeat
    ])
  ];
  const wsOrder = XLSX.utils.aoa_to_sheet(orderAoa);
  XLSX.utils.book_append_sheet(wb, wsOrder, '진행순서');

  // Unique garak sheets
  const addedSheets = new Set();
  sampleGeori.sections.forEach((sec) => {
    const cleanName = sec.garakName.replace('(마무리)', '').slice(0, 30);
    if (addedSheets.has(cleanName)) return;
    addedSheets.add(cleanName);

    const len = sec.tracks.kkwaenggwari.length;
    const headerRow = ['악기 \\ 정간'];
    for (let i = 1; i <= len; i++) headerRow.push(i);

    const aoa = [
      ['가락명', cleanName],
      ['기본 BPM', sec.bpm],
      [],
      headerRow,
      ['꽹과리(갱/지)', ...sec.tracks.kkwaenggwari],
      ['장구(궁/따/덩)', ...sec.tracks.janggu],
      ['징', ...sec.tracks.jing],
      ['북', ...sec.tracks.buk],
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    XLSX.utils.book_append_sheet(wb, ws, cleanName);
  });

  const safeTitle = sampleGeori.title.replace(/\s+/g, '_');
  XLSX.writeFile(wb, `${safeTitle}_정간보_양식.xlsx`);
};
