const fs = require('fs');
const path = require('path');
const fetch = require('node-fetch');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const IMAGES_FOLDER = './images';
const INVALID_IMAGES_FOLDER = './images_invalid';
const LOG_FILE = './errors.log';
const REPORTS_FOLDER = './reports';

if (!fs.existsSync(IMAGES_FOLDER)) fs.mkdirSync(IMAGES_FOLDER);
if (!fs.existsSync(INVALID_IMAGES_FOLDER)) fs.mkdirSync(INVALID_IMAGES_FOLDER);
if (!fs.existsSync(LOG_FILE)) fs.writeFileSync(LOG_FILE, '');
if (!fs.existsSync(REPORTS_FOLDER)) fs.mkdirSync(REPORTS_FOLDER);

let isRunning = false;
let totalImagesSaved = 0;
let totalInvalidImages = 0;
let totalErrors = 0;
const errorSummary = [];

// === Retry ===
const retryQueue = []; // { data, attempts: [{timestamp, reason}] }
const retryLog = [];

const NUM_WORKERS = 1; // Paralelné workery
const BATCH_SIZE = 150; // requesty na worker
const MAX_IMAGES = 10000; // Celkový počet obrázkov
const MAX_TIME_MS = 10000 * 1000; // Maximálny čas testu v ms
const DELAY_BETWEEN_BATCHES = 100; // ms oneskorenie medzi dávkami
// ==========================================

// === Validácia PNG ===
const MIN_VALID_SIZE_BYTES = 1.7 * 1024;
const MIN_IDAT_SIZE = 1724;

const isValidPng = (buffer) => {
  if (buffer.length < MIN_VALID_SIZE_BYTES)
    return {
      valid: false,
      reason: `príliš malý (${(buffer.length / 1024).toFixed(1)} KB)`,
    };

  const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!buffer.slice(0, 8).equals(PNG_SIGNATURE))
    return { valid: false, reason: 'chýbajúca PNG signature' };

  let offset = 8;
  let hasIDAT = false;
  let idatLength = 0;

  while (offset + 8 <= buffer.length) {
    const chunkLength = buffer.readUInt32BE(offset);
    const chunkType = buffer.slice(offset + 4, offset + 8).toString('ascii');

    if (chunkType === 'IDAT') {
      hasIDAT = true;
      idatLength += chunkLength;
    }

    if (chunkType === 'IEND') break;
    offset += 12 + chunkLength;
  }

  if (!hasIDAT) return { valid: false, reason: 'chýba IDAT chunk' };
  if (idatLength < MIN_IDAT_SIZE)
    return { valid: false, reason: `IDAT príliš malý (${idatLength} B)` };

  return { valid: true };
};
// =====================

const generateRandomData = () => {
  const templates = ['default'];
  const randomTemplate =
    templates[Math.floor(Math.random() * templates.length)];
  const typTemplate = ['akcia', 'novinka', 'superakcia', 'default'];
  switch (randomTemplate) {
    case 'default':
      return {
        width: 200,
        height: 200,
        html_path: '7cd67068-b91b-4124-8738-efa2ad924e4b',
        multi: false,
        rotation: 0,
        products: '1',
        tag_type: '',
        data: {
          _id: '6a1d8e94c0edb5828392302e',
          store: 'DEFAULT_STORE_CODE',
          sku: Math.floor(Math.random() * 10000000000).toString(),
          code: '4933478891',
          name: 'MILWAUKEE M18™ SDS-Plus vŕtacie kladivo 4-režimové s FIXTEC™, bez aku',
          description:
            'Napätie [V]: 18, Typ motora: Bezuhlíkový, Energia príklepu [J]: 2.3, Upínanie náradia: SDS-Plus, Hmotnostná trieda [kg]: 3, Počet akumulátorov [ks]: 0, Typ balenia: Heavy Duty Kufor, Max. otáčky bez zaťaženia [rpm]: 1400, Hmotnosť s aku [kg]: 3,5, Systém: M18™, Hmotnosť [kg]: 2.8, Typ produktu: Kladivá SDS-Plus, Automatické zastavenie: Nie, Výrobca: Milwaukee, Druh: Vysokovýkonné',
          price:
            Math.random() < 0.5 ?
              Math.round(Math.random() * 1.2 * 100) / 100
            : Math.round(331.2 * 1.2 * 100) / 100,
          price_exc_vat: Math.round(331.2 * 100) / 100,
          original_price: Math.round(331.2 * 1.2 * 100) / 100,
          qty: '10',
          qty_store: '0',
          rating: '2.0',
          is_new: 'false',
          label: '',
          variants: Math.random() < 0.5 ? 'true' : 'false',
          nfcUrl: 'https://www.stahlmann.sk/s/r/go/k/8VHC3g9lH',
          template: 'default',
          typ_template:
            typTemplate[Math.floor(Math.random() * typTemplate.length)],
          createdAt: '2026-06-01T13:52:20.563Z',
          updatedAt: '2026-06-02T12:10:26.743Z',
        },
      };

    default:
      throw new Error('Unknown template');
  }
};

const logError = (message) => {
  const timestamp = new Date().toISOString();
  fs.appendFileSync(LOG_FILE, `[${timestamp}] ${message}\n`);
  errorSummary.push(message);
  totalErrors++;
};

const logRetry = (sku, template, attemptNum, success, reason) => {
  const entry = {
    sku,
    template,
    attemptNum,
    success,
    reason,
    timestamp: new Date().toISOString(),
  };
  retryLog.push(entry);
  const icon = success ? '✓ OK' : 'znovu do fronty';
  console.warn(
    `↻ Retry #${attemptNum} ${sku} (${template}) — ${reason} — ${icon}`,
  );
};

const SAVE_VALID_IMAGES = false;

const saveImage = (buffer, sku, template) => {
  const { valid, reason } = isValidPng(buffer);

  if (valid) {
    totalImagesSaved++;
    if (SAVE_VALID_IMAGES) {
      const filePath = path.join(IMAGES_FOLDER, `${sku}.png`);
      fs.writeFileSync(filePath, buffer);
      console.log(
        `✓ Uložené: ${filePath} (${(buffer.length / 1024).toFixed(1)} KB)`,
      );
    }
  } else {
    totalInvalidImages++;
    const filePath = path.join(INVALID_IMAGES_FOLDER, `${sku}.png`);
    fs.writeFileSync(filePath, buffer);
    console.warn(`✗ Neplatný: ${filePath} — ${reason} | template: ${template}`);
    logError(`Invalid image ${sku} — ${reason} | template: ${template}`);
  }
};

const sendRequest = async (data) => {
  const url = 'http://localhost:3031/render';
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (response.status === 500) {
      return { success: false, shouldRetry: true, reason: 'HTTP 500' };
    }
    if (!response.ok) {
      return {
        success: false,
        shouldRetry: false,
        reason: `HTTP ${response.status}`,
      };
    }

    const buffer = await response.buffer();
    saveImage(buffer, data.data.sku, data.data.template);
    return { success: true };
  } catch (error) {
    return { success: false, shouldRetry: false, reason: error.message };
  }
};

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Spustí jeden retry request fire-and-forget — nečaká na výsledok,
 * takže nikdy neblokuje normálnych workerov ani ostatné retrye.
 * Ak znovu vráti 500, okamžite sa zaradí ďalší pokus.
 */
const scheduleRetry = (item) => {
  sendRequest(item.data)
    .then((result) => {
      const template = item.data['@template'] || item.data.template;
      const attemptNum = item.attempts.length + 1;
      item.attempts.push({
        timestamp: new Date().toISOString(),
        reason: result.reason || 'OK',
      });

      if (result.success) {
        logRetry(item.data.sku, template, attemptNum, true, 'OK');
      } else if (result.shouldRetry) {
        logRetry(item.data.sku, template, attemptNum, false, result.reason);
        if (isRunning) {
          scheduleRetry(item); // ďalší pokus — fire-and-forget, bez blokovania
        } else {
          logError(
            `RETRY NEDOKONČENÉ ${item.data.sku} — test zastavený po ${attemptNum} pokusoch`,
          );
        }
      } else {
        logError(
          `RETRY FAILED ${item.data.sku} — ${result.reason} (po ${attemptNum} pokusoch)`,
        );
      }
    })
    .catch((err) => {
      logError(`RETRY EXCEPTION ${item.data.sku} — ${err.message}`);
    });
};

const runWorker = async (workerId, workerImages, startTime) => {
  let sent = 0;

  while (sent < workerImages && isRunning) {
    if (Date.now() - startTime >= MAX_TIME_MS) {
      console.log(
        `Worker ${workerId}: časový limit vypršal po ${sent} obrázkoch.`,
      );
      break;
    }

    const batchCount = Math.min(BATCH_SIZE, workerImages - sent);
    console.log(
      `Worker ${workerId}: odpáľujem ${batchCount} requestov NARAZ (celkom ${sent}/${workerImages})...`,
    );

    // Vygeneruj všetky dáta pre batch
    const batchData = Array.from({ length: batchCount }, () =>
      generateRandomData(),
    );

    // Odpáľ všetky naraz cez Promise.all
    const results = await Promise.all(
      batchData.map((data) => sendRequest(data)),
    );

    // Spracuj výsledky
    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      const data = batchData[i];

      if (result.success) {
        // ok
      } else if (result.shouldRetry) {
        const item = {
          data,
          attempts: [
            { timestamp: new Date().toISOString(), reason: result.reason },
          ],
        };
        retryLog.push({
          sku: data.sku,
          template: data['@template'] || data.template,
          attemptNum: 0,
          success: false,
          reason: result.reason,
          timestamp: new Date().toISOString(),
        });
        console.warn(
          `→ Worker ${workerId}: ${data.sku} → retry (fire-and-forget)`,
        );
        scheduleRetry(item);
      } else {
        logError(`FAILED ${data.sku} — ${result.reason}`);
      }
    }

    sent += batchCount;

    if (sent < workerImages && DELAY_BETWEEN_BATCHES > 0) {
      await delay(DELAY_BETWEEN_BATCHES);
    }
  }

  console.log(`Worker ${workerId}: dokončený (${sent} požiadaviek odoslaných)`);
};

const createReport = (testNumber, totalTime, stoppedByTime) => {
  const reportFileName = path.join(
    REPORTS_FOLDER,
    `Performance_Test_${testNumber}.txt`,
  );
  const stopReason =
    stoppedByTime ? 'Časový limit'
    : isRunning ? 'Dokončené'
    : 'Manuálne zastavené';

  const totalProcessed = totalImagesSaved + totalInvalidImages;
  const invalidPct =
    totalProcessed > 0 ?
      ((totalInvalidImages / totalProcessed) * 100).toFixed(1)
    : '0.0';

  const retrySuccess = retryLog.filter((r) => r.success).length;
  const retryStillPending = retryQueue.length;
  const uniqueRetriedIds = new Set(retryLog.map((r) => r.sku)).size;

  const retrySection =
    `---------------------------------------------\n` +
    `Retry Summary:\n` +
    `  Unikátnych requestov retried: ${uniqueRetriedIds}\n` +
    `  Celkom retry pokusov:         ${retryLog.length}\n` +
    `  Úspešne dokončené cez retry:  ${retrySuccess}\n` +
    `  Zostatok vo fronte (timeout): ${retryStillPending}\n` +
    (retryLog.length > 0 ?
      '\nRetry detail:\n' +
      retryLog
        .map(
          (r) =>
            `  [${r.timestamp}] ${r.sku} (${r.template}) | pokus #${r.attemptNum} | ${r.reason} | ${r.success ? '✓' : '↻'}`,
        )
        .join('\n') +
      '\n'
    : '  (žiadne retry)\n');

  const reportContent =
    `Performance Test ${testNumber}\n` +
    `Date: ${new Date().toLocaleString()}\n` +
    `---------------------------------------------\n` +
    `Konfigurácia: ${NUM_WORKERS} workerov, batch ${BATCH_SIZE}, max ${MAX_IMAGES} obr., max ${MAX_TIME_MS / 1000}s\n` +
    `Dôvod ukončenia: ${stopReason}\n` +
    `Total Time: ${totalTime.toFixed(2)} seconds\n` +
    `---------------------------------------------\n` +
    `Total Images Processed: ${totalProcessed}\n` +
    `Total Images Valid:     ${totalImagesSaved}\n` +
    `Total Images Invalid:   ${totalInvalidImages} (${invalidPct}%)\n` +
    `  → uložené v: ${INVALID_IMAGES_FOLDER}\n` +
    `Total HTTP Errors:      ${totalErrors - totalInvalidImages}\n` +
    `Total Errors (spolu):   ${totalErrors}\n` +
    retrySection +
    `---------------------------------------------\n` +
    `Error Summary:\n` +
    errorSummary.join('\n') +
    '\n';

  fs.writeFileSync(reportFileName, reportContent);
  console.log(`\nReport: ${reportFileName}`);
};

const runTest = async () => {
  const startTime = Date.now();
  const testNumber = fs.readdirSync(REPORTS_FOLDER).length + 1;

  const imagesPerWorker = Math.ceil(MAX_IMAGES / NUM_WORKERS);
  console.log(
    `Spúšťam ${NUM_WORKERS} workerov paralelne, každý ~${imagesPerWorker} obrázkov sekvenčne...`,
  );
  console.log(`Časový limit: ${MAX_TIME_MS / 1000}s`);

  const timeoutHandle = setTimeout(() => {
    if (isRunning) {
      console.log(
        `\nČasový limit ${MAX_TIME_MS / 1000}s dosiahnutý – zastavujem workerov...`,
      );
      isRunning = false;
    }
  }, MAX_TIME_MS);

  await Promise.all(
    Array.from({ length: NUM_WORKERS }, (_, i) =>
      runWorker(i + 1, imagesPerWorker, startTime),
    ),
  );

  clearTimeout(timeoutHandle);

  const totalTime = (Date.now() - startTime) / 1000;
  const stoppedByTime = totalTime >= MAX_TIME_MS / 1000 - 1;
  createReport(testNumber, totalTime, stoppedByTime);

  console.log(`\nHotovo! Čas: ${totalTime.toFixed(2)}s`);
  console.log(`  ✓ Platné:       ${totalImagesSaved}`);
  console.log(`  ✗ Neplatné:     ${totalInvalidImages}`);
  console.log(`  ↻ Retry pokusov: ${retryLog.length}`);
  console.log(`  ! Chyby:        ${totalErrors}`);
  isRunning = false;
};

rl.on('line', (input) => {
  const command = input.trim().toLowerCase();
  if (command === 'start') {
    if (isRunning) {
      console.log('Už beží.');
      return;
    }
    console.log('Štartujem test...');
    isRunning = true;
    totalImagesSaved = 0;
    totalInvalidImages = 0;
    totalErrors = 0;
    errorSummary.length = 0;
    retryQueue.length = 0;
    retryLog.length = 0;
    runTest();
  } else if (command === 'stop') {
    if (!isRunning) {
      console.log('Nezbeží.');
      return;
    }
    console.log('Zastavujem...');
    isRunning = false;
  } else {
    console.log('Príkazy: "start" | "stop"');
  }
});

console.log('Zadaj "start" pre spustenie testu alebo "stop" pre zastavenie.');
