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
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x - size / 6, y, size / 3.2, 0, Math.PI * 2);
  ctx.arc(x + size / 7, y - size / 8, size / 3.6, 0, Math.PI * 2);
  ctx.arc(x + size / 8, y + size / 7, size / 3.8, 0, Math.PI * 2);
  ctx.fill();
  strokeMarker(ctx);
}
