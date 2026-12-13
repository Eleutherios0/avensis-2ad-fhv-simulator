import type { TechstreamLog, TechstreamSample } from './types';

/**
 * Decodes raw CSV bytes from Toyota Techstream exports, automatically handling
 * UTF-16LE BOM (FF FE), UTF-16BE BOM (FE FF), UTF-8 BOM, BOM-less UTF-16LE with
 * interleaved NUL bytes, and Windows-1252 / ISO-8859-1 European encodings.
 */
export function decodeTechstreamArrayBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 2) {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) {
      return new TextDecoder('utf-16le').decode(bytes.subarray(2));
    }
    if (bytes[0] === 0xfe && bytes[1] === 0xff) {
      return new TextDecoder('utf-16be').decode(bytes.subarray(2));
    }
  }
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3));
  }

  // Detect BOM-less UTF-16LE (common in older Windows Techstream exports)
  const checkLen = Math.min(bytes.length, 256);
  if (checkLen >= 16) {
    let oddNulls = 0;
    for (let i = 1; i < checkLen; i += 2) {
      if (bytes[i] === 0) oddNulls++;
    }
    if (oddNulls > checkLen * 0.25) {
      return new TextDecoder('utf-16le').decode(bytes);
    }
  }

  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/\0/g, '');
  } catch {
    return new TextDecoder('windows-1252').decode(bytes).replace(/\0/g, '');
  }
}

/**
 * Parses numbers in European comma-decimal format (e.g. "80,92" -> 80.92)
 * as well as standard dot-decimal strings, stripping units like "kPa", "°C", "V".
 */
export function parseEuNumber(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/"/g, '');
  if (!trimmed || trimmed === '-' || trimmed.toLowerCase() === 'n/a') return undefined;
  // Extract first signed numeric token allowing comma or dot decimal
  const match = trimmed.match(/[-+]?\d+(?:[.,]\d+)?/);
  if (!match) return undefined;
  const normalized = match[0].replace(',', '.');
  const val = Number(normalized);
  return Number.isFinite(val) ? val : undefined;
}

function splitDelimitedLine(line: string): string[] {
  // Toyota Techstream exports are usually tab-delimited; fallback to semicolon/comma if no tabs
  if (line.includes('\t')) {
    return line.split('\t').map((c) => c.trim().replace(/^"|"$/g, ''));
  }
  if (line.includes(';')) {
    return line.split(';').map((c) => c.trim().replace(/^"|"$/g, ''));
  }
  return line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
}

function normalizeKey(label: string): string {
  return label.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function assignFieldToSample(sample: TechstreamSample, key: string, rawVal: string): void {
  const nk = normalizeKey(key);
  sample.raw[key] = rawVal;
  const num = parseEuNumber(rawVal);

  if (nk.includes('sampletime') || nk === 'time' || nk.includes('elapsedtime')) {
    if (num !== undefined) sample.sampleTimeSec = num;
    return;
  }
  if (nk.includes('enginespeed') || nk === 'rpm') {
    if (num !== undefined) sample.engineSpeedRpm = num;
    return;
  }
  if (nk.includes('coolanttemp') || nk === 'ect') {
    if (num !== undefined) sample.coolantTempC = num;
    return;
  }
  if (nk.includes('batteryvolt') || nk.includes('batvolt') || nk.includes('batteryvoltage')) {
    if (num !== undefined) sample.batteryVoltageV = num;
    return;
  }
  if (nk === 'maf' || nk.includes('massairflow')) {
    if (num !== undefined) sample.mafGs = num;
    return;
  }
  if (nk === 'map' || nk.includes('manifoldabs') || nk.includes('intakemanifoldpress')) {
    if (num !== undefined) sample.mapKpa = num;
    return;
  }
  if (nk.includes('fuelpress') && !nk.includes('target')) {
    if (num !== undefined) {
      // Techstream reports Fuel Press in kPa (e.g. 98960 kPa) or MPa (98.96 MPa)
      sample.fuelPressMpa = num > 500 ? num / 1000 : num;
    }
    return;
  }
  if (nk.includes('targetegrposition') || nk.includes('targetegr')) {
    if (num !== undefined) sample.targetEgrPct = num;
    return;
  }
  if (nk.includes('egrliftsensorvolt') || nk.includes('egrposition')) {
    if (num !== undefined) sample.egrLiftSensorVoltPct = num;
    return;
  }
  if (nk.includes('egrcloselrn')) {
    if (num !== undefined) sample.egrCloseLrnValV = num;
    return;
  }
  if (nk.includes('actualthrottle') || nk.includes('throttleposition')) {
    if (num !== undefined) sample.actualThrottlePct = num;
    return;
  }
  if (nk.includes('vnturbo') || nk.includes('vntcommand')) {
    if (num !== undefined) sample.vntCommandPct = num;
    return;
  }
  if (nk.includes('differentialpress') || nk.includes('dpfdiff')) {
    if (num !== undefined) sample.dpfDiffPressureKpa = num;
    return;
  }
  if (nk.includes('exhausttemp') && (nk.includes('b1s1') || nk.includes('1'))) {
    if (num !== undefined && !nk.includes('b1s2')) sample.exhaustTempB1S1C = num;
    return;
  }
  if (nk.includes('exhausttemp') && (nk.includes('b1s2') || nk.includes('2'))) {
    if (num !== undefined) sample.exhaustTempB1S2C = num;
    return;
  }
  if (nk.includes('exhaustfueladditionfb') || nk.includes('fueladditionfb')) {
    if (num !== undefined) sample.exhaustFuelAdditionFb = num;
    return;
  }
  if (nk.includes('dpnrdpfstatus') || nk.includes('dpfpmblock') || nk.includes('reju')) {
    sample.dpfStatusText = rawVal;
    return;
  }
  if (nk.includes('injectionfeedbackval') || nk.includes('injectorfeedback')) {
    if (num !== undefined) {
      if (!sample.injectorFeedback) sample.injectorFeedback = [0, 0, 0, 0];
      if (nk.includes('1')) sample.injectorFeedback[0] = num;
      else if (nk.includes('2')) sample.injectorFeedback[1] = num;
      else if (nk.includes('3')) sample.injectorFeedback[2] = num;
      else if (nk.includes('4')) sample.injectorFeedback[3] = num;
    }
  }
}

/**
 * Parses a Toyota Techstream multi-section tab-delimited CSV file:
 * - DTC Information
 * - Monitor
 * - Freeze Frame Data (key-value rows with 1..N time columns)
 * - Tester Snapshot Data (tabular live recording rows)
 */
export function parseTechstreamCsv(text: string, fileName: string = 'TechstreamLog.csv'): TechstreamLog {
  const cleaned = text.replace(/\0/g, '').replace(/^\uFEFF/, '');
  const lines = cleaned.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

  const dtcs: TechstreamLog['dtcs'] = [];
  const monitors: TechstreamLog['monitors'] = [];
  const freezeFrames: TechstreamLog['freezeFrames'] = [];
  const snapshotSamples: TechstreamSample[] = [];

  type Section = 'none' | 'dtc' | 'monitor' | 'ffd' | 'snapshot';
  let section: Section = 'none';
  let snapshotHeaders: string[] = [];
  let ffdSamples: TechstreamSample[] = [];
  let ffdTitle = 'Freeze Frame';

  const flushFfd = () => {
    if (ffdSamples.length > 0) {
      ffdSamples.forEach((s, idx) => {
        if (Object.keys(s.raw).length > 0) {
          freezeFrames.push({
            label: ffdSamples.length > 1 ? `${ffdTitle} #${idx + 1}` : ffdTitle,
            sample: s,
          });
        }
      });
      ffdSamples = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    if (!rawLine.trim()) continue;

    const cols = splitDelimitedLine(rawLine);
    const firstLower = (cols[0] ?? '').toLowerCase();
    const joinedLower = cols.join(' ').toLowerCase();

    // Detect section headers
    if (firstLower.includes('dtc information') || firstLower === 'trouble codes') {
      flushFfd();
      section = 'dtc';
      continue;
    }
    if (firstLower.includes('monitor') && cols.length <= 4 && !firstLower.includes('egr')) {
      flushFfd();
      section = 'monitor';
      continue;
    }
    if (firstLower.includes('freeze frame')) {
      flushFfd();
      section = 'ffd';
      ffdTitle = cols[0] || 'Freeze Frame';
      continue;
    }
    if (
      firstLower.includes('tester snapshot') ||
      (joinedLower.includes('sample time') && (joinedLower.includes('engine speed') || joinedLower.includes('coolant temp')))
    ) {
      flushFfd();
      section = 'snapshot';
      if (joinedLower.includes('sample time') || joinedLower.includes('engine speed')) {
        snapshotHeaders = cols;
      } else {
        snapshotHeaders = [];
      }
      continue;
    }

    if (section === 'dtc') {
      // Look for standard OBD code like P2002, P0400, B2799
      const codeCol = cols.find((c) => /^[PBCU][0-9A-F]{4}$/i.test(c));
      if (codeCol) {
        const idx = cols.indexOf(codeCol);
        dtcs.push({
          code: codeCol.toUpperCase(),
          description: cols[idx + 1] || 'Detected DTC',
          status: cols[idx + 2],
        });
      }
      continue;
    }

    if (section === 'monitor') {
      if (cols.length >= 2 && cols[0] && !firstLower.includes('monitor name')) {
        monitors.push({ name: cols[0], status: cols[1] });
      }
      continue;
    }

    if (section === 'ffd') {
      if (cols.length < 2) continue;
      if (firstLower === 'parameter' || firstLower === 'item' || firstLower === 'data list') {
        continue;
      }
      // Techstream FFD has Parameter | Value 1 | Value 2 | ... | Units (sometimes unit is last column)
      const paramName = cols[0];
      // Determine numeric/value columns (ignore trailing pure unit column if present)
      let valueCols = cols.slice(1).filter((c) => c !== '');
      if (
        valueCols.length >= 2 &&
        parseEuNumber(valueCols[valueCols.length - 1]) === undefined &&
        /^(rpm|v|°c|c|kpa|mpa|g\/s|%|mm3\/st|ma|s|km\/h|km)$/i.test(valueCols[valueCols.length - 1])
      ) {
        valueCols = valueCols.slice(0, -1);
      }
      if (ffdSamples.length < valueCols.length) {
        for (let k = ffdSamples.length; k < valueCols.length; k++) {
          ffdSamples.push({ sampleIndex: k, sampleTimeSec: k * 0.5, raw: {} });
        }
      }
      valueCols.forEach((val, idx) => {
        assignFieldToSample(ffdSamples[idx], paramName, val);
      });
      continue;
    }

    if (section === 'snapshot') {
      if (snapshotHeaders.length === 0) {
        if (joinedLower.includes('sample') || joinedLower.includes('engine speed') || joinedLower.includes('coolant')) {
          snapshotHeaders = cols;
        }
        continue;
      }
      // Skip units row (e.g. "sec", "RPM", "°C")
      const numericCells = cols.filter((c) => parseEuNumber(c) !== undefined).length;
      if (numericCells < 2) continue;

      const sample: TechstreamSample = {
        sampleIndex: snapshotSamples.length,
        sampleTimeSec: snapshotSamples.length * 2.5,
        raw: {},
      };
      snapshotHeaders.forEach((hdr, colIdx) => {
        if (hdr && cols[colIdx] !== undefined) {
          assignFieldToSample(sample, hdr, cols[colIdx]);
        }
      });
      snapshotSamples.push(sample);
    }
  }

  flushFfd();

  // Fallback: if file had no explicit section headers, try parsing as a direct tabular CSV
  if (snapshotSamples.length === 0 && freezeFrames.length === 0 && lines.length >= 2) {
    const headers = splitDelimitedLine(lines[0]);
    for (let i = 1; i < lines.length; i++) {
      const cols = splitDelimitedLine(lines[i]);
      if (cols.length < 2) continue;
      const numericCells = cols.filter((c) => parseEuNumber(c) !== undefined).length;
      if (numericCells < 2) continue;
      const sample: TechstreamSample = {
        sampleIndex: snapshotSamples.length,
        sampleTimeSec: snapshotSamples.length * 2.0,
        raw: {},
      };
      headers.forEach((h, idx) => {
        if (h && cols[idx] !== undefined) assignFieldToSample(sample, h, cols[idx]);
      });
      snapshotSamples.push(sample);
    }
  }

  return {
    fileName,
    dtcs,
    monitors,
    freezeFrames,
    snapshotSamples,
  };
}

/**
 * Built-in sample Techstream CSV representing the owner's real Avensis T25 2AD-FHV
 * Freeze Frame + Live Recording (with European comma decimals!) so users can test
 * the CSV Player immediately with one click or drop their own real Techstream .CSV file.
 */
export const SAMPLE_AVENSIS_TECHSTREAM_CSV = `DTC Information
Code\tDescription\tStatus
P2002\tParticulate Trap Efficiency Below Threshold Bank 1\tCurrent / History
P0400\tExhaust Gas Recirculation Flow\tCurrent / History
B2799\tEngine Immobiliser System\tHistory

Monitor
Monitor Name\tStatus
EGR / VVT OBD Monitor\tFail
DPNR / DPF Monitor\tIncomplete

Freeze Frame Data (P2002 - 2693 RPM Load)
Parameter\tFrame -2\tFrame -1\tTrigger 0\tFrame +1\tFrame +2\tUnit
Engine Speed\t2426\t2588\t2693\t2640\t2602\tRPM
Battery Voltage\t12,2\t12,3\t12,2\t12,1\t12,1\tV
Coolant Temp\t89\t89\t89\t89\t89\t°C
MAF\t80,92\t94,10\t104,34\t98,65\t88,40\tg/s
MAP\t188\t198\t207\t201\t192\tkPa
Fuel Press\t98960\t105400\t111460\t108200\t101300\tkPa
Target EGR Position\t13,7\t8,4\t0,0\t0,0\t4,2\t%
EGR Lift Sensor Volt %\t71,8\t74,2\t78,5\t78,4\t76,1\t%
VN Turbo Command\t74\t66\t55\t58\t64\t%
DPF Differential Pressure\t-0,329\t-0,079\t-2,708\t0,300\t-0,329\tkPa
Exhaust Temperature B1S1\t575,6\t576,1\t576,8\t576,4\t575,9\t°C
Exhaust Temperature B1S2\t518,7\t521,0\t524,3\t523,1\t520,8\t°C
Exhaust Fuel Addition FB\t1,26\t1,26\t1,26\t1,26\t1,26\t
Injection Feedback Val #1\t-0,2\t-0,2\t-0,2\t-0,2\t-0,2\tmm3/st
Injection Feedback Val #2\t-0,2\t-0,2\t-0,2\t-0,2\t-0,2\tmm3/st
Injection Feedback Val #3\t0,4\t0,4\t0,4\t0,4\t0,4\tmm3/st
Injection Feedback Val #4\t-0,4\t-0,4\t-0,4\t-0,4\t-0,4\tmm3/st

Tester Snapshot Data
Sample Time\tCoolant Temp\tEngine Speed\tBattery Voltage\tMAF\tMAP\tTarget EGR Position\tActual Throttle Position\tEGR Close Lrn. Val.\tDPF Differential Pressure\tExhaust Temperature B1S1\tExhaust Temperature B1S2\tDPNR/DPF Status Reju(PM)\tExhaust Fuel Addition FB
0,0\t43\t0\t12,5\t0,62\t101\t0,0\t0,0\t3,94\t-0,829\t42,0\t40,5\tBlock\t1,26
2,5\t45\t1000\t12,3\t13,80\t95\t70,1\t68,0\t3,94\t-0,780\t165,2\t148,0\tBlock\t1,26
5,0\t48\t1000\t12,2\t12,95\t94\t82,4\t79,0\t3,94\t-0,810\t192,4\t174,5\tBlock\t1,26
7,5\t51\t1000\t12,2\t12,40\t94\t89,8\t89,0\t3,95\t-0,840\t210,8\t191,2\tBlock\t1,26
10,0\t54\t1650\t12,2\t31,20\t124\t42,0\t24,0\t3,94\t-1,120\t285,0\t260,4\tBlock\t1,26
12,5\t57\t2774\t12,1\t47,75\t158\t12,5\t6,0\t3,93\t-1,950\t398,5\t362,0\tBlock\t1,26
15,0\t60\t2693\t12,1\t104,34\t207\t0,0\t4,0\t3,93\t-2,708\t576,8\t524,3\tBlock\t1,26
17,5\t62\t1000\t12,1\t12,60\t95\t88,2\t87,0\t3,94\t-0,795\t345,0\t328,0\tBlock\t1,26
`;
