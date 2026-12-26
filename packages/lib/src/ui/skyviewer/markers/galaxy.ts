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
  ctx.beginPath();
  ctx.ellipse(x, y, size / 2 + 1, size / 3.2, -Math.PI / 5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  strokeMarker(ctx);
}
