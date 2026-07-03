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
const BATCH_SIZE = 160; // requesty na worker
const MAX_IMAGES = 2000; // Celkový počet obrázkov
const MAX_TIME_MS = 10000 * 1000; // Maximálny čas testu v ms
const DELAY_BETWEEN_BATCHES = 20; // ms oneskorenie medzi dávkami
// ==========================================

// === Validácia PNG ===
const MIN_VALID_SIZE_BYTES = 1.5 * 1024;
const MIN_IDAT_SIZE = 1524;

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
  const templates = ['PECIVO_V01', 'NORMAL_V01', 'MASO_V01', 'DELI_V01'];
  // const templates = ['NORMAL_V01'];
  const randomTemplate =
    templates[Math.floor(Math.random() * templates.length)];

  const NORMAL_V01_DIMENSIONS = ['360x184', '296x152', '200x200', '152x152'];
  const NORMAL_V01_DIMENSIONS_SPLIT =
    NORMAL_V01_DIMENSIONS[
      Math.floor(Math.random() * NORMAL_V01_DIMENSIONS.length)
    ].split('x');

  const MASO_V01_DIMENSIONS = [
    '360x184',
    '296x152',
    '200x200',
    '152x152',
    '400x300',
    '296x160',
    '250x122',
    '296x144',
  ];
  const MASO_V01_DIMENSIONS_SPLIT =
    MASO_V01_DIMENSIONS[
      Math.floor(Math.random() * MASO_V01_DIMENSIONS.length)
    ].split('x');

  const PECIVO_V01_DIMENSIONS = ['360x184', '296x152', '400x300'];
  const PECIVO_V01_DIMENSIONS_SPLIT =
    PECIVO_V01_DIMENSIONS[
      Math.floor(Math.random() * PECIVO_V01_DIMENSIONS.length)
    ].split('x');

  const DELI_V01_DIMENSIONS = [
    '360x184',
    '296x152',
    '200x200',
    '152x152',
    '296x160',
    '250x122',
    '296x144',
  ];
  const DELI_V01_DIMENSIONS_SPLIT =
    DELI_V01_DIMENSIONS[
      Math.floor(Math.random() * DELI_V01_DIMENSIONS.length)
    ].split('x');

  switch (randomTemplate) {
    case 'NORMAL_V01':
      return {
        '@labelId': `W${Math.floor(1000000 + Math.random() * 9000000)}`,
        '@page': 0,
        '@preload': false,
        '@skipOnEqualImage': false,
        '@taskPriority': 'HIGH',
        '@template': 'NORMAL_V01.xsl',
        Article: {
          Label: {
            Store4Color: 1,
            StoreAScan: 1,
            height: NORMAL_V01_DIMENSIONS_SPLIT[1],
            isRed: 0,
            isYellow: 1,
            type: 'GRAPHIC_2_6_YEL_NFC_N',
            width: NORMAL_V01_DIMENSIONS_SPLIT[0],
          },
          _details: {
            ArtComm1: {
              name: 'Základní popis: ',
              value:
                'Rýže dlouhozrnná loupaná ve varných sáčcích.\nBalení obsahuje 8 sáčků.\nSypká a nadýchaná.\nSnadné otevírání sáčku.',
            },
            Conditions: { name: 'Podmínky: ', value: 'Skladujte v suchu.\n' },
            Ingredients: {
              name: 'Složení: ',
              value: 'Rýže dlouhozrnná loupaná.\n',
            },
            NutriCarbo: { name: 'Sacharidy: ', value: '23,4 g' },
            NutriFat: { name: 'Tuky: ', value: '0,1 g' },
            NutriKCAL: { name: 'Energie kcal: ', value: '121 kcal' },
            NutriKJ: { name: 'Energie kJ: ', value: '448 kJ' },
            NutriPortion: { name: 'Porce: ', value: '100 g' },
            NutriProtein: { name: 'Bílkoviny: ', value: '2,7 g' },
            NutriSalt: { name: 'Sůl: ', value: '0 g' },
            NutriSatFat: { name: 'Nenasycené mastné kyseliny: ', value: '0 g' },
            NutriSugar: { name: 'z toho cukry: ', value: '0,1 g' },
          },
          _selposition: 'zxd048 B / 4 / 02 / 2Sv',
          _traceable: {
            produceraddress: {
              value: 'Mělnická 133, 277 32, Byšice, Česká republika',
            },
            producertext: { value: 'Výrobce: Vitana, a.s.' },
            store: { value: '195' },
          },
          allergens: '',
          codesdescription: '20296377 • 8593837254774',
          commname1: 'Vitana Rýže dlouhozrnná',
          commname2: '',
          cottext1: 'perlivé víno/dosyc.oxidem uhličitým',
          cottext2: 'artartarstraarstar arstarstrstarstrats',
          cottext3: '',
          creditse: '2',
          creditsh: '0',
          defaultean: Math.floor(
            1000000000000 + Math.random() * 9000000000000,
          ).toString(),
          department: '1030120040010',
          description1: '',
          description2: '',
          empties2text: '',
          emptiestext: '',
          epop: '03B87788C396',
          itemid: '20296377',
          legalclassif: '',
          maxqtytext: '',
          name: 'MINERALKA PERLIVA 1,5L',
          nutriscore: '',
          pludescription: '',
          price2discount: '',
          price2glyph: '',
          price2old: '',
          price2points: '0',
          price2text: '',
          price2unittext: '',
          price2value: '0',
          pricediscount: '',
          priceeudiscount: '',
          priceeumadiscount: '',
          priceeutext: '48,90',
          priceglyph: 'O',
          priceold: '69,90',
          pricetext: (10 + Math.random() * 100).toFixed(2),
          priceunittext: '1 kg = 61,13 Kč',
          pricevalue: '48.9',
          productglyph1: '',
          productglyph2: '',
          productglyph3: '',
          repletext: 'D',
          shortname: 'VITANA RÝŽE VS 800G',
          store: '195',
          suppliertext: 'ORKLA FOODS ČESKO A SLOVENSKO A.S.',
          template: 'NORMAL_V01',
          ts: '2024-09-20 10:15:53',
          volumetext: '800 g',
        },
      };

    case 'MASO_V01':
      return {
        '@labelId': `D${Math.floor(1000000 + Math.random() * 9000000)}`,
        '@page': 0,
        '@preload': false,
        '@skipOnEqualImage': false,
        '@taskPriority': 'HIGH',
        '@template': 'MASO_V01.xsl',
        Article: {
          Label: {
            Store4Color: 1,
            StoreAScan: 1,
            height: MASO_V01_DIMENSIONS_SPLIT[1],
            isRed: 0,
            isYellow: 1,
            type: 'GRAPHIC_4_2_YEL_NFC_N',
            width: MASO_V01_DIMENSIONS_SPLIT[0],
          },
          _details: {
            Conditions: {
              name: 'Podmínky: ',
              value: 'Skladujte při teplotě 0°C až 4°C\n',
            },
            Ingredients: {
              name: 'Složení: ',
              value: 'Hovězí zadní bez kosti\nUrčeno k tepelné úpravě\n',
            },
            SaleDays: { name: 'Dnů prodeje: ', value: '1' },
          },
          _selposition: 'zxf019 A / 3 / 02 / 1So',
          _traceable: {
            beeftypecz: {
              list: 'beef_category',
              maxlength: '',
              name: 'Kategorie: ',
              required: true,
              value: 'Kategorie: Array',
            },
            cutapprovalnumber: {
              list: false,
              maxlength: '20',
              name: '',
              required: true,
              value: '321',
            },
            lotnumber: {
              list: false,
              maxlength: '20',
              name: 'Identifikační číslo: ',
              required: true,
              value: 'Identifikační číslo: 422',
            },
            originfullorbirth: {
              list: 'country_origin',
              maxlength: '',
              name: 'Narozeno v: ',
              required: true,
              value: 'Narozeno v: Array',
            },
            produceraddress: { value: 'Radlická 520/117, 158 00 Praha 5' },
            producertext: { value: 'Výrobce: SAVENCIA Fromage & Dairy C' },
            slaughtapprovalnumber: {
              list: false,
              maxlength: '20',
              name: '',
              required: true,
              value: '123',
            },
            store: { value: '195' },
          },
          allergens: '',
          codesdescription: '26044743 • 8594159203655',
          commname1: 'Hovězí zadní b.k.',
          commname2: 'test',
          cottext1: '',
          cottext2: '',
          cottext3: '',
          creditse: '0',
          creditsh: '0',
          defaultean: '26044743',
          department: '4010010020010',
          description1: '',
          description2: '',
          empties2text: '',
          emptiestext: '',
          epop: '0764DADEC692',
          itemid: '26044743',
          legalclassif: 'Výsekové maso hovězí',
          maxqtytext: '',
          name: 'HOVĚZÍ ZADNÍ B.K PP',
          nutriscore: '',
          pludescription: '0753',
          price2discount: '',
          price2glyph: '',
          price2old: '',
          price2points: '0',
          price2text: '',
          price2unittext: '',
          price2value: '0',
          pricediscount: '-27 %',
          priceeudiscount: '',
          priceeumadiscount: '',
          priceeutext: '0,00',
          priceglyph: 'P',
          priceold: '329rb',
          pricetext: (10 + Math.random() * 100).toFixed(2),
          priceunittext: 'cena za 1 kg',
          pricevalue: '239',
          productglyph1: '',
          productglyph2: '',
          productglyph3: '',
          repletext: '',
          shortname: 'HOVĚZÍ ZADNÍ B.K',
          store: '195',
          suppliertext: 'MASO UZENINY POLIČKA, A.S.',
          template: 'MASO_V01',
          ts: '2024-09-20 10:23:16',
          volumetext: '1 kg',
        },
      };

    case 'PECIVO_V01':
      return {
        '@labelId': `Q${Math.floor(1000000 + Math.random() * 9000000)}`,
        '@page': 0,
        '@preload': false,
        '@skipOnEqualImage': false,
        '@taskPriority': 'HIGH',
        '@template': 'PECIVO_V01.xsl',
        Article: {
          Label: {
            Store4Color: 1,
            StoreAScan: 1,
            height: PECIVO_V01_DIMENSIONS_SPLIT[1],
            isRed: 1,
            isYellow: 1,
            type: 'GRAPHIC_6_0_YEL_NFC_N',
            width: PECIVO_V01_DIMENSIONS_SPLIT[0],
          },
          _details: {
            ArtComm1: {
              name: 'Základní popis: ',
              value: 'Bio banány, 4 ks v balení.',
            },
            ArtComm2: {
              name: 'Další popis: ',
              value:
                'Země původu se může lišit dle dodávky. Možné země původu: Kolumbie, Ekvádor, Mexiko, Kostarika, Dominikásnká republika. ',
            },
            SaleDays: { name: 'Dnů prodeje: ', value: '0' },
          },
          _selposition: 't53820 H / 2P/ 04 / 1Sv',
          _traceable: {
            bioproduction: {
              list: false,
              maxlength: '30',
              name: 'Zemědělská produkce: ',
              required: true,
              value: 'Zemědělská produkce: EU/mimo EU',
            },
            originfullorbirth: {
              list: 'country_origin',
              maxlength: '',
              name: 'Země původu: ',
              required: true,
              value: 'Země původu: Array',
            },
            produceraddress: { value: 'Měchnov 33, 257 26 Divišov' },
            producertext: { value: 'Distributor: BAKKER s.r.o.' },
            store: { value: '195' },
          },
          allergens: '',
          codesdescription: '20457167 • 8590681000625',
          commname1: 'Bio Banány',
          commname2: "Nature's Promise",
          cottext1: 'běžné pečivo pšeničné',
          cottext2: 'ze zmrazeného polotovaru',
          cottext3: '1278',
          creditse: '1',
          creditsh: '0',
          defaultean: '20457167',
          department: '4060010020010',
          description1: '',
          description2: '',
          empties2text: '',
          emptiestext: '',
          epop: '053B8776C89E',
          itemid: '20457167',
          legalclassif: '',
          maxqtytext: '',
          name: 'NP BIO BANÁNY',
          nutriscore: '',
          pludescription: '9999',
          price2discount: '',
          price2glyph: '',
          price2old: '',
          price2points: '0',
          price2text: '',
          price2unittext: '',
          price2value: '0',
          pricediscount: '-20%',
          priceeudiscount: '',
          priceeumadiscount: '',
          priceeutext: '0,00',
          priceglyph: Math.random() < 0.5 ? 'B' : 'C',
          priceold: '999rb',
          pricetext: (10 + Math.random() * 100).toFixed(2),
          priceunittext: 'cena za 1 kg',
          pricevalue: '39.9',
          productglyph1: 'É',
          productglyph2: '',
          productglyph3: '',
          repletext: '',
          shortname: 'NP BIO BANÁNY',
          store: '195',
          suppliertext: 'BAKKER, S.R.O.',
          template: 'PECIVO_V01',
          ts: '2024-09-20 10:23:13',
          volumetext: '1 kg',
        },
      };

    case 'DELI_V01':
      return {
        '@labelId': `T${Math.floor(1000000 + Math.random() * 9000000)}`,
        '@page': 0,
        '@preload': false,
        '@skipOnEqualImage': false,
        '@taskPriority': 'HIGH',
        '@template': 'DELI_V01',
        Article: {
          Label: {
            Store4Color: 1,
            StoreAScan: 1,
            fw: '32',
            height: DELI_V01_DIMENSIONS_SPLIT[1],
            identification: '12',
            isNebular: '1',
            isRed: 1,
            isYellow: 1,
            width: DELI_V01_DIMENSIONS_SPLIT[0],
          },
          store: '195',
          itemid: '20453985',
          name: 'DEBRECÍNSKÉ PÁRKY',
          shortname: 'DEBRECÍNSKÉ PÁRKY',
          commname1: 'Debrecínské párky',
          commname2: '',
          description1: 'Masný výrobek tepelně oprac, uzený',
          description2: '',
          allergens: '',
          cottext1: '',
          cottext2: '',
          cottext3: '75 % masa',
          legalclassif: 'Masný výrobek tepelně opracovaný, uzený.',
          defaultean: '20453985',
          codesdescription: '20453985',
          pludescription: '4009',
          priceglyph: 'F',
          price2glyph: '',
          productglyph1: '',
          productglyph2: 'z',
          productglyph3: '',
          pricediscount: '-21 %',
          priceold: '22,90b',
          pricetext: (10 + Math.random() * 100).toFixed(2),
          priceunittext: 'cena za 100g',
          pricevalue: '179',
          price2discount: '',
          price2old: '',
          price2text: '',
          price2unittext: '',
          price2value: '0',
          priceeudiscount: '',
          priceeumadiscount: '',
          priceeutext: '0,00',
          volumetext: '100 g',
          suppliertext: 'MP KRÁSNO, A.S.',
          emptiestext: '',
          empties2text: '',
          nutriscore: '',
          price2points: '0',
          maxqtytext: '',
          creditse: '3',
          creditsh: '0',
          repletext: '',
          department: '4020010010010',
          template: 'DELI_V01',
          ts: '2025-10-10 04:09:11',
          epop: '24-2E-EF-80',
          _details: {
            Ingredients: {
              name: 'Složení: ',
              value:
                'Vepřové maso 75 %, pitná voda, vepřové\nkůže, jedlá sůl, vepřová bílkovina, aroma, koření,\nextrakty koření, cukr, stabilizátor E451,\nantioxidant E316, česnek, barvivo - paprikový\nextrakt, konzervant E250.\nBez lepku.\n',
            },
            Conditions: {
              name: 'Podmínky: ',
              value: 'Skladujte při teplotě \u002B1°C až \u002B5°C\n',
            },
            SaleDays: { name: 'Dnů prodeje: ', value: '1' },
          },
          _selposition: 'zaf122 B / 10/ 02 / 1',
          _traceable: {
            store: { value: '110' },
            producertext: {
              value: 'Výrobce: MP Krásno, a.s., Hranická 430/34',
            },
            produceraddress: {
              value: 'Krásno nad Bečvou, 757 01 Valašské Meziříčí',
            },
          },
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

const logRetry = (labelId, template, attemptNum, success, reason) => {
  const entry = {
    labelId,
    template,
    attemptNum,
    success,
    reason,
    timestamp: new Date().toISOString(),
  };
  retryLog.push(entry);
  const icon = success ? '✓ OK' : 'znovu do fronty';
  console.warn(
    `↻ Retry #${attemptNum} ${labelId} (${template}) — ${reason} — ${icon}`,
  );
};

const SAVE_VALID_IMAGES = false;

const saveImage = (buffer, labelId, template) => {
  const { valid, reason } = isValidPng(buffer);

  if (valid) {
    totalImagesSaved++;
    if (SAVE_VALID_IMAGES) {
      const filePath = path.join(IMAGES_FOLDER, `${labelId}.png`);
      fs.writeFileSync(filePath, buffer);
      console.log(
        `✓ Uložené: ${filePath} (${(buffer.length / 1024).toFixed(1)} KB)`,
      );
    }
  } else {
    totalInvalidImages++;
    const filePath = path.join(INVALID_IMAGES_FOLDER, `${labelId}.png`);
    fs.writeFileSync(filePath, buffer);
    console.warn(`✗ Neplatný: ${filePath} — ${reason} | template: ${template}`);
    logError(`Invalid image ${labelId} — ${reason} | template: ${template}`);
  }
};

const sendRequest = async (data) => {
  const url = 'http://localhost:3334/service/task/preview/image';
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
    saveImage(buffer, data['@labelId'], data['@template'] || data.template);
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
        logRetry(item.data['@labelId'], template, attemptNum, true, 'OK');
      } else if (result.shouldRetry) {
        logRetry(
          item.data['@labelId'],
          template,
          attemptNum,
          false,
          result.reason,
        );
        if (isRunning) {
          scheduleRetry(item); // ďalší pokus — fire-and-forget, bez blokovania
        } else {
          logError(
            `RETRY NEDOKONČENÉ ${item.data['@labelId']} — test zastavený po ${attemptNum} pokusoch`,
          );
        }
      } else {
        logError(
          `RETRY FAILED ${item.data['@labelId']} — ${result.reason} (po ${attemptNum} pokusoch)`,
        );
      }
    })
    .catch((err) => {
      logError(`RETRY EXCEPTION ${item.data['@labelId']} — ${err.message}`);
    });
};

/**
 * Jeden worker: posiela requesty SEKVENČNE (ako v produkcii).
 * Pri HTTP 500 hodí request do retryQueue a ide ďalej.
 */
// const runWorker = async (workerId, workerImages, startTime) => {
//   let sent = 0;
//   while (sent < workerImages && isRunning) {
//     if (Date.now() - startTime >= MAX_TIME_MS) {
//       console.log(
//         `Worker ${workerId}: časový limit vypršal po ${sent} obrázkoch.`,
//       );
//       break;
//     }

//     const batchCount = Math.min(BATCH_SIZE, workerImages - sent);
//     console.log(
//       `Worker ${workerId}: dávka ${batchCount} requestov (celkom ${sent}/${workerImages})...`,
//     );

//     for (let i = 0; i < batchCount && isRunning; i++) {
//       if (Date.now() - startTime >= MAX_TIME_MS) {
//         console.log(`Worker ${workerId}: časový limit vypršal počas dávky.`);
//         return;
//       }

//       const data = generateRandomData();
//       const result = await sendRequest(data);

//       if (result.success) {
//         // ok
//       } else if (result.shouldRetry) {
//         const item = {
//           data,
//           attempts: [
//             { timestamp: new Date().toISOString(), reason: result.reason },
//           ],
//         };
//         retryLog.push({
//           labelId: data['@labelId'],
//           template: data['@template'] || data.template,
//           attemptNum: 0,
//           success: false,
//           reason: result.reason,
//           timestamp: new Date().toISOString(),
//         });
//         console.warn(
//           `→ Worker ${workerId}: ${data['@labelId']} → retry (fire-and-forget)`,
//         );
//         scheduleRetry(item); // spustí sa na pozadí, worker ide okamžite ďalej
//       } else {
//         logError(`FAILED ${data['@labelId']} — ${result.reason}`);
//       }

//       sent++;
//     }

//     if (sent < workerImages && DELAY_BETWEEN_BATCHES > 0) {
//       await delay(DELAY_BETWEEN_BATCHES);
//     }
//   }
//   console.log(`Worker ${workerId}: dokončený (${sent} požiadaviek odoslaných)`);
// };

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
          labelId: data['@labelId'],
          template: data['@template'] || data.template,
          attemptNum: 0,
          success: false,
          reason: result.reason,
          timestamp: new Date().toISOString(),
        });
        console.warn(
          `→ Worker ${workerId}: ${data['@labelId']} → retry (fire-and-forget)`,
        );
        scheduleRetry(item);
      } else {
        logError(`FAILED ${data['@labelId']} — ${result.reason}`);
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
  const uniqueRetriedIds = new Set(retryLog.map((r) => r.labelId)).size;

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
            `  [${r.timestamp}] ${r.labelId} (${r.template}) | pokus #${r.attemptNum} | ${r.reason} | ${r.success ? '✓' : '↻'}`,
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
