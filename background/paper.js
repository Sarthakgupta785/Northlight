/* One sheet of paper from what the window has ready for it, as a PDF. When it is too much for one page it is written a little smaller.
   The white edge belongs to the page itself (window/windows.css), or the dark color of the window would be printed there. */
const pages = (pdf) => pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g)?.length || 0;
export async function onePage(page) {
  let pdf; for (const scale of [1, 0.9, 0.8, 0.7, 0.6]) { pdf = await page.printToPDF({ pageSize: 'A4', printBackground: true, scale, margins: { top: 0, bottom: 0, left: 0, right: 0 } }); if (pages(pdf) <= 1) break; } return pdf;
}
