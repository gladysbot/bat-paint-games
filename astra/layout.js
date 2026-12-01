/* World coordinates are independent of CSS pixels and device pixel ratio. */
(() => {
  function layout(width,height) {
    const portrait=width/height<1.18;
    const h=portrait?910:620, w=width*h/Math.max(1,height);
    const islandScale=portrait?Math.min(w/660,.94):Math.min(1,w/1300);
    const batScale=portrait?Math.min(w/690,.97):Math.min(1.07,w/1250);
    return {w,h,portrait,islandScale,batScale,
      islandX:w*(portrait?.64:.755),islandY:h*(portrait?.695:.603),
      introX:w*(portrait?.29:.462),introY:h*(portrait?.525:.487),
      playX:w*(portrait?.32:.345),playY:h*(portrait?.49:.5)};
  }
  if(typeof module!=='undefined' && module.exports) module.exports=layout;
  else globalThis.chromaLayout=layout;
})();
