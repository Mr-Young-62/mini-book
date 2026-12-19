import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SCREENSHOT_DIR =
  process.env.QA_SCREENSHOT_DIR || path.resolve(process.cwd(), 'test-results', 'qa-screenshots');

const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
] as const;

const TEST_BOOKS = [
  {
    isbn: '9780132350884',
    title: 'Clean Code',
    authors: 'Robert C. Martin',
    publisher: 'Prentice Hall',
    year: '2008',
    pages: '464',
    category: 'Teknologi',
    stock: '2',
  },
  {
    isbn: '9789799731234',
    title: 'Bumi Manusia',
    authors: 'Pramoedya Ananta Toer',
    publisher: 'Lentera Dipantara',
    year: '2005',
    pages: '535',
    category: 'Sastra',
    stock: '3',
  },
  {
    isbn: '9786020332956',
    title: 'Filosofi Kopi',
    authors: 'Dewi Lestari',
    publisher: 'Bentang Pustaka',
    year: '2012',
    pages: '142',
    category: 'Fiksi',
    stock: '1',
  },
];

async function assertNoHorizontalOverflow(page: Page, contextLabel: string) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow at ${contextLabel}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`,
  ).toBeLessThanOrEqual(metrics.innerWidth);
}

async function navigateTab(page: Page, ariaLabel: string) {
  const viewportWidth = page.viewportSize()?.width ?? 1440;
  if (viewportWidth <= 900) {
    const mobileBtn = page.locator('.mobile-bottom-nav').getByRole('button', { name: ariaLabel });
    if (await mobileBtn.count()) {
      await mobileBtn.first().click();
      return;
    }
    await page.locator('.main-header').getByRole('button', { name: ariaLabel }).first().click();
    return;
  }
  await page.locator('.sidebar-panel').getByRole('button', { name: ariaLabel }).first().click();
}

test.describe('MeelieFont Local Test Mode E2E & Visual QA', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test('executes full catalog, scanner fallback, loan/return, reports CSV, settings backup, and captures multi-viewport visual QA', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.addInitScript(() => {
      // Disable live getUserMedia camera hardware access cleanly in headless CI so permission/fallback UI renders deterministically.
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: undefined,
      });
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // 1. Seed isolated test books through Scanner manual ISBN fallback UI
    await navigateTab(page, 'Pindai ISBN');
    await expect(page.getByRole('heading', { name: /Pindai/i })).toBeVisible();

    // Verify invalid ISBN feedback
    await page.locator('#manual-isbn-input').fill('12345');
    await page.getByRole('button', { name: 'Cari buku' }).click();
    await expect(page.getByText('Format ISBN tidak sesuai')).toBeVisible();

    for (const sample of TEST_BOOKS) {
      await page.locator('#manual-isbn-input').fill(sample.isbn);
      await page.getByRole('button', { name: 'Cari buku' }).click();

      const titleInput = page.getByLabel('Judul buku', { exact: true });
      await expect(titleInput).toBeVisible();
      await titleInput.fill(sample.title);
      await page.getByLabel('Penulis buku (pisahkan dengan koma)').fill(sample.authors);
      await page.locator('#scan-publisher').fill(sample.publisher);
      await page.locator('#scan-year').fill(sample.year);
      await page.locator('#scan-pages').fill(sample.pages);
      await page.locator('#scan-category').fill(sample.category);
      await page.locator('#scan-stock').fill(sample.stock);

      await page.getByRole('button', { name: 'Simpan ke rak' }).click();
      await expect(page.getByText(/berhasil disimpan ke rak/i)).toBeVisible();
      await page.getByRole('button', { name: 'Pindai buku lain' }).click();
    }

    // 2. Create one active/overdue loan for Loan Management + Dashboard visual QA
    await navigateTab(page, 'Pinjaman');
    await expect(page.getByRole('heading', { level: 1, name: 'Pinjaman' })).toBeVisible();
    await page.getByRole('button', { name: /Catat pinjaman/i }).first().click();

    const loanDialog = page.getByRole('dialog', { name: 'Catat pinjaman baru' });
    await expect(loanDialog).toBeVisible();
    await loanDialog.getByRole('button', { name: /Clean Code/i }).first().click();
    await loanDialog.locator('#loan-borrower-name').fill('Budi Santoso');
    await loanDialog.getByRole('button', { name: 'Simpan pinjaman' }).click();
    await expect(loanDialog).toBeHidden();
    await expect(page.getByText('Peminjam: Budi Santoso')).toBeVisible();

    // Mark returned and reopen to test circulation workflow
    await page.getByRole('button', { name: 'Tandai dikembalikan' }).click();
    await expect(page.getByRole('button', { name: 'Tandai dipinjam lagi' })).toBeVisible();
    await page.getByRole('button', { name: 'Tandai dipinjam lagi' }).click();
    await expect(page.getByRole('button', { name: 'Tandai dikembalikan' })).toBeVisible();

    // Dismiss any lingering transient toasts before multi-viewport interactive QA screenshots
    while (await page.getByRole('button', { name: 'Tutup notifikasi' }).count()) {
      await page.getByRole('button', { name: 'Tutup notifikasi' }).first().click();
      await page.waitForTimeout(180);
    }

    // 3. Multi-viewport Visual QA capture across all core views
    const snap = async (filename: string) => {
      await page.waitForTimeout(360);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, filename), fullPage: true });
    };

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      // Dashboard
      await navigateTab(page, 'Beranda');
      await expect(page.getByText('Clean Code').first()).toBeVisible();
      await assertNoHorizontalOverflow(page, `dashboard-${vp.name}`);
      await snap(`01-dashboard-${vp.name}.png`);

      // Bookshelf (Wooden 9-slice)
      await navigateTab(page, 'Rak Buku');
      await expect(page.getByRole('heading', { level: 1, name: 'Rak Buku' })).toBeVisible();
      await assertNoHorizontalOverflow(page, `bookshelf-shelf-${vp.name}`);
      await snap(`02-bookshelf-shelf-${vp.name}.png`);

      // Bookshelf Grid & Table (Catalog)
      await page.getByTitle('Tampilan Kotak').click();
      await assertNoHorizontalOverflow(page, `bookshelf-grid-${vp.name}`);
      await snap(`03-catalog-grid-${vp.name}.png`);

      await page.getByTitle('Tampilan Daftar').click();
      await assertNoHorizontalOverflow(page, `bookshelf-table-${vp.name}`);
      await snap(`04-catalog-table-${vp.name}.png`);
      await page.getByTitle('Tampilan Rak').click();

      // Loans
      await navigateTab(page, 'Pinjaman');
      await expect(page.getByRole('heading', { level: 1, name: 'Pinjaman' })).toBeVisible();
      await assertNoHorizontalOverflow(page, `loans-${vp.name}`);
      await snap(`05-loans-${vp.name}.png`);

      // Scanner
      await navigateTab(page, 'Pindai ISBN');
      await expect(page.getByRole('heading', { name: /Pindai/i })).toBeVisible();
      await assertNoHorizontalOverflow(page, `scanner-${vp.name}`);
      await snap(`06-scanner-${vp.name}.png`);

      // Reports
      await navigateTab(page, 'Laporan');
      await expect(page.getByRole('heading', { level: 1, name: 'Laporan Koleksi' })).toBeVisible();
      await assertNoHorizontalOverflow(page, `reports-${vp.name}`);
      await snap(`07-reports-${vp.name}.png`);

      // Settings
      await navigateTab(page, 'Pengaturan');
      await expect(page.getByRole('heading', { level: 1, name: 'Pengaturan' })).toBeVisible();
      await assertNoHorizontalOverflow(page, `settings-${vp.name}`);
      await snap(`08-settings-${vp.name}.png`);
    }

    // 4. Verify CSV Export on Reports & Profile Save + JSON Backup download on Settings
    await page.setViewportSize({ width: 1440, height: 900 });
    await navigateTab(page, 'Laporan');
    const [csvDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Unduh CSV/i }).click(),
    ]);
    expect(csvDownload.suggestedFilename()).toMatch(/\.csv$/);

    await navigateTab(page, 'Pengaturan');
    await page.locator('#settings-lib-name').fill('Perpustakaan Uji MeelieFont');
    await page.getByRole('button', { name: 'Simpan pengaturan' }).click();
    await expect(page.getByText('Pengaturan berhasil disimpan.')).toBeVisible();

    const [backupDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Unduh cadangan/i }).click(),
    ]);
    expect(backupDownload.suggestedFilename()).toMatch(/^meeliefont-backup-.*\.json$/);
    const downloadedBackupPath = await backupDownload.path();
    expect(downloadedBackupPath).toBeTruthy();

    // 5. Verify backup error recovery (malformed JSON & incompatible schema) and clean wipe + restore
    const restoreInput = page.getByLabel('Pilih berkas cadangan JSON');

    await restoreInput.setInputFiles({
      name: 'malformed.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{broken json', 'utf-8'),
    });
    await expect(page.getByText('Format berkas bukan JSON yang valid.')).toBeVisible();
    await expect(page.getByText('3 buku', { exact: true })).toBeVisible();

    await restoreInput.setInputFiles({
      name: 'incompatible-schema.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ schemaVersion: 99, books: [], loans: [] }), 'utf-8'),
    });
    await expect(page.getByText('Versi skema cadangan (99) tidak didukung.')).toBeVisible();
    await expect(page.getByText('3 buku', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: /Hapus data lokal/i }).click();
    await page.getByRole('button', { name: /Ya, hapus/i }).click();
    await expect(page.getByText('0 buku', { exact: true })).toBeVisible();
    await expect(page.getByText('0 pinjaman', { exact: true })).toBeVisible();

    await restoreInput.setInputFiles(downloadedBackupPath!);
    await expect(page.getByText('3 buku', { exact: true })).toBeVisible();
    await expect(page.getByText('1 pinjaman', { exact: true })).toBeVisible();
    await expect(page.locator('#settings-lib-name')).toHaveValue('Perpustakaan Uji MeelieFont');

    await navigateTab(page, 'Beranda');
    await expect(page.getByText('Clean Code').first()).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
