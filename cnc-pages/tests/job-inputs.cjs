const partPhotoBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j7l8AAAAASUVORK5CYII=';
const partPhoto = 'data:image/png;base64,' + partPhotoBase64;
async function uploadPartPhoto(page) {
  if (await page.locator('#jobPartImagePreview').isVisible()) return;
  await page.locator('#jobPartImageUpload').setInputFiles({name:'part.png', mimeType:'image/png', buffer:Buffer.from(partPhotoBase64,'base64')});
  await page.waitForFunction(()=>!document.getElementById('jobPartImagePreview').hidden);
}
module.exports = {partPhoto,uploadPartPhoto};
