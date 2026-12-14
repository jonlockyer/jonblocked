export const graphicsPresets = {
  performance:{pixelRatio:.8,maxWidth:1120,showcaseSize:192,rings:12,segments:20,scenery:7,particles:.22},
  balanced:{pixelRatio:1.25,maxWidth:1440,showcaseSize:288,rings:16,segments:28,scenery:10,particles:.6},
  high:{pixelRatio:2,maxWidth:2080,showcaseSize:448,rings:24,segments:40,scenery:11,particles:1},
};

export const texturePresets = {
  low:{detail:0,thumbnailSize:128},
  medium:{detail:1,thumbnailSize:176},
  high:{detail:2,thumbnailSize:224},
};

const miles = new Intl.NumberFormat(undefined,{minimumFractionDigits:3,maximumFractionDigits:3});
export function formatDistance(meters, unit) {
  return unit==="m"?Math.floor(meters).toLocaleString()+" m":miles.format(meters/1609.344)+" mi";
}
