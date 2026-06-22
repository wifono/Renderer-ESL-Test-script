process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const fs = require('fs');
const path = require('path');
const fetch = require('node-fetch');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const IMAGES_FOLDER = './images';
if (!fs.existsSync(IMAGES_FOLDER)) fs.mkdirSync(IMAGES_FOLDER);

const LOG_FILE = './errors.log';
const REPORTS_FOLDER = './reports';
if (!fs.existsSync(LOG_FILE)) fs.writeFileSync(LOG_FILE, '');
if (!fs.existsSync(REPORTS_FOLDER)) fs.mkdirSync(REPORTS_FOLDER);

let isRunning = false;
let totalImagesSaved = 0;
let totalErrors = 0;
const errorSummary = [];

const generateRandomData = () => {
  const templates = ['NORMAL_V01'];

  const randomTemplate =
    templates[Math.floor(Math.random() * templates.length)];

  switch (randomTemplate) {
    case 'akcia':
      return {
        '@labelId': `D${Math.floor(1100000 + Math.random() * 9000000)}`,
        template: 'akcia',
        width: 400,
        height: 300,

        data: {
          width: 400,
          height: 300,
          type: 'NEWTON_GRAPHIC_1_54_BIT2_4C_NFC',
          page: '1',
          store: 'marketing',
          esl: 'F50BDE157098',
          nfcURL: 'https://www.nov.sk/F50BDE157098',
          hasNFC: true,
          isDualScreen: false,
          dualScreenPage: '',
          antialiasing: false,
          _id: '69eb45b2f9a84700defbddbb',
          store: 'DEFAULT_STORE_CODE',
          sku: 'AWAPMEU04MP',
          ean: ['195950619102'],
          model: 'MEU04MP/A',
          name: 'Apple Watch SE 40mm Silver Aluminium Case with White Sport Band',
          price: (10 + Math.random() * 10).toFixed(2),
          template: 'akcia',
          createdAt: '2026-04-24T10:28:02.883Z',
          updatedAt: '2026-05-05T09:38:47.657Z',
        },
      };

    case 'NORMAL_V01':
      return {
        '@labelId': `D${Math.floor(1100000 + Math.random() * 9000000)}`,
        '@page': 0,
        '@preload': false,
        '@skipOnEqualImage': false,
        '@taskPriority': 'HIGH',
        '@template': 'NORMAL_V01.xsl',
        Article: {
          Label: {
            Store4Color: 1,
            StoreAScan: 0,
            fw: '32',
            height: '152',
            identification: '12',
            isNebular: '1',
            isRed: 1,
            isYellow: 1,
            width: '296',
          },
          _details: {
            AlergContains: {
              name: 'Obsahuje alergeny: ',
              value: '7',
            },
            ArtComm1: {
              name: 'Základní popis: ',
              value:
                'Smetanový krém s příchutí vanilky.\nBez želatiny, škrobu, xanthanu, barviv.\nBez našlehání dusíkem.\nObsah sušiny minimálně 31 %. Obsah tuku v sušině minimálně 30 %.\nPoctivý a dobrý již od roku 1966.',
            },
            ArtComm2: {
              name: 'Další popis: ',
              value: 'Vydutí víčka není na závadu.',
            },
            Conditions: {
              name: 'Podmínky: ',
              value:
                'Uchovejte při teplotě od +2 °C do +8 °C. \nPo otevření ihned spotřebujte.\n',
            },
            Ingredients: {
              name: 'Složení: ',
              value:
                '50,7 % TVAROHU, 36 % SMETANY, cukr, 0,75 % kakaa, přírodní vanilkové aroma, tuk v sušině minimálně 30 %,\nsušina minimálně 31 %.\n',
            },
            NutriCarbo: {
              name: 'Sacharidy: ',
              value: '14 g',
            },
            NutriFat: {
              name: 'Tuky: ',
              value: '11,4 g',
            },
            NutriKCAL: {
              name: 'Energie kcal: ',
              value: '187 kcal',
            },
            NutriKJ: {
              name: 'Energie kJ: ',
              value: '782 kJ',
            },
            NutriPortion: {
              name: 'Porce: ',
              value: '100 g',
            },
            NutriProtein: {
              name: 'Bílkoviny: ',
              value: '7,2 g',
            },
            NutriSalt: {
              name: 'Sůl: ',
              value: '0,08 g',
            },
            NutriSatFat: {
              name: 'z toho nasycené mastné kyseliny: ',
              value: '7,5 g',
            },
            NutriSugar: {
              name: 'z toho cukry: ',
              value: '14 g',
            },
          },
          _selposition: 'zad018 C / 3 / 01 / 5Sv\u002B1w',
          _traceable: {
            produceraddress: {
              value:
                'Rudolfovská tř. 246/83, 370 01 České Budějovice, Česká republika',
            },
            producertext: {
              value: 'Výrobce: MADETA a.s.',
            },
            store: {
              value: '632',
            },
          },
          allergens: '',
          codesdescription: '24153126 • 8593803662237',
          commname1: 'Lindt Čokoláda oříšky',
          commname2: '',
          cottext1: 'ZÁKAZ PRODEJE',
          cottext2: 'OSOBÁM MLADŠÍM 18 LET',
          cottext3: '',
          creditse: '3',
          creditsh: '0',
          defaultean: '24153126',
          department: '2020040060040',
          description1: '',
          description2: '',
          empties2text: '',
          emptiestext: '',
          epop: '03E39051C395',
          itemid: '24153126',
          legalclassif: '',
          maxqtytext: '',
          name: 'LIPÁNEK DUO MAXI KAK/VAN 130 G',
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
          priceeutext: '20,00',
          priceglyph: 'P',
          priceold: '23,90b',
          pricetext: '159JA',
          priceunittext: '1 kg = 130,00 Kč',
          pricevalue: '16.9',
          productglyph1: '',
          productglyph2: '',
          productglyph3: 'I',
          repletext: 'T',
          shortname: 'LIPÁNEK DUO MAX.130G',
          store: '195',
          suppliertext: 'MADETA A. S.',
          template: 'NORMAL_V01',
          ts: '2025-11-26 04:27:58',
          volumetext: '130 g',
        },
      };
    case 'default':
      return {
        '@labelId': `D${Math.floor(1100000 + Math.random() * 9000000)}`,
        template: 'default',
        width: 296,
        height: 160,
        data: {
          name: 'LL Donut s čokoládovou príchuťou 55g',
          action: 'názov akcie',
          allergens: '1,2,3',
          supplier: 'Dodavatel',
          unit_quantity: '0.055',
          unit_measure: 'kg',
          sku: '123456',
          ean: '213452143',
          price: (10 + Math.random() * 10).toFixed(2),
          sale_price: '10,00',
          rp_name: 'Zaloh za obal',
          rp_price: '0,15',
          description: 'Spotreba 24h',
          spec: 'Rozmrazeny vyrobok',
          spec2: 'Treba uvariť',
          unit_price: '17,777',
          price_30days: '9,919',
          original_price: '19,99',
          discount: '-12%',
          type: 'akcia',
          template: 'default',
          page: '1',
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

const saveImage = (buffer, labelId) => {
  const filePath = path.join(IMAGES_FOLDER, `${labelId}.png`);
  fs.writeFileSync(filePath, buffer);
  totalImagesSaved++;
  console.log(`Image saved: ${filePath}`);
};

const sendRequest = async (data) => {
  const url = 'http://localhost:3334/service/task/preview/image';
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }

    const buffer = await response.buffer();
    saveImage(buffer, data['@labelId']);
  } catch (error) {
    const errorMessage = `Request failed for labelId ${data['@labelId']}: ${error.message}`;
    console.error(errorMessage);
    logError(errorMessage);
  }
};

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const sendBatchOfRequests = async (batchSize) => {
  console.log(`Starting batch of ${batchSize} requests...`);
  const promises = Array.from({ length: batchSize }).map(() =>
    sendRequest(generateRandomData()),
  );
  await Promise.all(promises);
};

const createReport = (
  testNumber,
  totalTime,
  totalImages,
  totalErrors,
  errorSummary,
) => {
  const reportFileName = path.join(
    REPORTS_FOLDER,
    `Performance_Test_${testNumber}.txt`,
  );

  const reportContent =
    `Performance Test ${testNumber}\n` +
    `Date: ${new Date().toLocaleString()}\n` +
    `---------------------------------------------\n` +
    `Total Time: ${totalTime.toFixed(2)} seconds\n` +
    `Total Images Processed: ${totalImages}\n` +
    `Total Images Saved: ${totalImagesSaved}\n` +
    `Total Errors: ${totalErrors}\n` +
    `---------------------------------------------\n` +
    `Error Summary:\n` +
    errorSummary.join('\n') +
    '\n';

  fs.writeFileSync(reportFileName, reportContent);
  console.log(`\nReport saved: ${reportFileName}`);
};

const sendRequestsInBatches = async (
  batchSize,
  maxImages,
  maxTime,
  delayBetweenBatches,
) => {
  const totalBatches = Math.ceil(maxImages / batchSize);
  const startTime = Date.now();
  let testNumber = fs.readdirSync(REPORTS_FOLDER).length + 1;

  for (
    let batchIndex = 0;
    batchIndex < totalBatches && isRunning;
    batchIndex++
  ) {
    const elapsedTime = (Date.now() - startTime) / 1000;
    if (elapsedTime >= maxTime) {
      console.log(`Time limit (${maxTime} seconds) reached.`);
      break;
    }

    console.log(
      `\n--- Sending batch ${batchIndex + 1} of ${batchSize} requests ---`,
    );
    await sendBatchOfRequests(batchSize);

    if (batchIndex < totalBatches - 1) {
      console.log(`Waiting ${delayBetweenBatches} ms before the next batch...`);
      await delay(delayBetweenBatches);
    }
  }

  const totalTime = (Date.now() - startTime) / 1000;
  createReport(testNumber, totalTime, maxImages, totalErrors, errorSummary);
  console.log(
    `\nAll requests completed. Total time: ${totalTime.toFixed(2)} seconds.`,
  );
  console.log(`Total images saved: ${totalImagesSaved}`);
  console.log(`Total errors: ${totalErrors}`);
};

rl.on('line', (input) => {
  const command = input.trim().toLowerCase();

  switch (command) {
    case 'start':
      if (isRunning) {
        console.log('Sending is already running.');
      } else {
        console.log('Starting request sending...');
        isRunning = true;
        totalImagesSaved = 0;
        totalErrors = 0;
        errorSummary.length = 0;
        sendRequestsInBatches(150, 30000, 60, 0.1);
      sendRequestsInBatches(150, 30000, 60, 0.1)

        // sendRequestsInBatches(10, 10000, 60, 500);
        // sendRequestsInBatches(5, 10000, 30, 10);
        // sendRequestsInBatches(100, 10000, 30, 200);
        // sendRequestsInBatches(100, 10000, 20, 500);
        // sendRequestsInBatches(70, 10000, 20, 500);
        // sendRequestsInBatches(50, 10000, 35, 1); // Batch size: 50, Max images: 15k, Max time: 1 min, Delay: 1s
      }
      break;

    case 'stop':
      if (!isRunning) {
        console.log('Sending is already stopped.');
      } else {
        console.log('Stopping request sending...');
        isRunning = false;
      }
      break;

    default:
      console.log('Unknown command. Use "start" to begin or "stop" to halt.');
      break;
  }
});

console.log('Enter "start" to begin sending requests or "stop" to halt.');
