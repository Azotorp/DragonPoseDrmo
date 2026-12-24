// Envelopes include all posed vertices relative to the flight roots.
// Use the inward maxima independently even when the cycles drift out of phase.
export function formation(left,right) {
  const gap=.09*Math.max(left.maxX-left.minX,right.maxX-right.minX);
  const separation=left.maxX-right.minX+gap;
  const x=-(left.minX+separation+right.maxX)/2;
  const bottom=Math.min(left.minY,right.minY), top=Math.max(left.maxY,right.maxY);
  return {x:[x,x+separation],gap,centerY:(bottom+top)/2,
    halfWidth:-x-left.minX,halfHeight:(top-bottom)/2,
    nearZ:Math.max(left.maxZ,right.maxZ)};
}

export function framing(bounds,aspect) {
  const {halfWidth,halfHeight,nearZ}=bounds;
  // Keep perspective mild even on tall phones so head pitch stays attainable.
  const tan=Math.min(.48,.43/aspect);
  const depth=Math.max(halfWidth/(.95*aspect),halfHeight/.67)/tan;
  return {distance:nearZ+depth,fov:360*Math.atan(tan)/Math.PI,
    travel:.93*depth*tan-halfHeight};
}
