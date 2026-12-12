// Serve only the optional browser assets that Pages publishes alongside index.html.
const path=require('node:path');
module.exports=async context=>{
  await context.route(/^http:\/\/localhost:\d+\/(offline\.html|dwg-runtime\.json|drawing-example\.png)\?v=/,route=>{
    const name=path.basename(new URL(route.request().url()).pathname);
    return route.fulfill({path:path.join(__dirname,'../public',name)});
  });
};
