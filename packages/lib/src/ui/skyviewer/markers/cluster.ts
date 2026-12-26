function strokeMarker(ctx: CanvasRenderingContext2D): void {
  ctx.strokeStyle = "rgba(0, 0, 0, 0.45)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function draw(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  const radius = size / 4.2;
  const offset = size / 4.4;
  const points: [number, number][] = [
    [x, y - offset],
    [x - offset, y + offset * 0.7],
    [x + offset, y + offset * 0.7],
  ];
  ctx.fillStyle = color;
  for (const [px, py] of points) {
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
    strokeMarker(ctx);
  }
}
