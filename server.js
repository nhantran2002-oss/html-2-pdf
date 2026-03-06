const express = require('express');
const puppeteer = require('puppeteer');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'HTML to PDF Agent',
    endpoints: {
      'POST /convert': 'Convert HTML to PDF',
      'POST /convert/url': 'Convert URL to PDF',
    },
  });
});

// Convert HTML string to PDF
app.post('/convert', async (req, res) => {
  const { html, options = {} } = req.body;

  if (!html) {
    return res.status(400).json({ error: 'Missing required field: html' });
  }

  let browser;
  try {
    browser = await launchBrowser();
    const page = await browser.newPage();

    await page.setContent(html, { waitUntil: 'networkidle0' });

    const pdfBuffer = await page.pdf({
      format: options.format || 'A4',
      printBackground: options.printBackground ?? true,
      margin: options.margin || { top: '20px', right: '20px', bottom: '20px', left: '20px' },
      landscape: options.landscape || false,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${options.filename || 'output.pdf'}"`);
    res.send(pdfBuffer);
  } catch (err) {
    console.error('Conversion error:', err.message);
    res.status(500).json({ error: 'PDF conversion failed', details: err.message });
  } finally {
    if (browser) await browser.close();
  }
});

// Convert a URL to PDF
app.post('/convert/url', async (req, res) => {
  const { url, options = {} } = req.body;

  if (!url) {
    return res.status(400).json({ error: 'Missing required field: url' });
  }

  try {
    new URL(url); // validate URL
  } catch {
    return res.status(400).json({ error: 'Invalid URL' });
  }

  let browser;
  try {
    browser = await launchBrowser();
    const page = await browser.newPage();

    await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });

    const pdfBuffer = await page.pdf({
      format: options.format || 'A4',
      printBackground: options.printBackground ?? true,
      margin: options.margin || { top: '20px', right: '20px', bottom: '20px', left: '20px' },
      landscape: options.landscape || false,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${options.filename || 'output.pdf'}"`);
    res.send(pdfBuffer);
  } catch (err) {
    console.error('URL conversion error:', err.message);
    res.status(500).json({ error: 'PDF conversion failed', details: err.message });
  } finally {
    if (browser) await browser.close();
  }
});

async function launchBrowser() {
  return puppeteer.launch({
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--no-first-run',
      '--no-zygote',
      '--single-process',
    ],
  });
}

app.listen(PORT, () => {
  console.log(`HTML to PDF Agent running on port ${PORT}`);
});
