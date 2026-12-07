"use strict";
/// <reference path="./artist-api.d.ts" />
// Edit these two functions to change the projection. Reload the stage to apply.
window.resonancePatch = {
    // Normalized coordinates, upper-left origin. Offsets are in stage-height units.
    displace(x, y, controls, out) {
        const q = controls.field(x, y), memory = controls.wake(x, y);
        const strain = Math.tanh(q * 0.5 * controls.macros.travel);
        out.dx = 0.018 * strain;
        out.dy = 0.065 * strain + 0.014 * memory;
        // The patch bay can send a CC, a note, a spectral band or a local gate here.
        out.dx += controls.routes.shear * 0.023 * Math.sin(y * 19 + controls.clock.phase * 0.5);
        out.dy += controls.routes.fold * 0.028 * Math.sin(x * 12 + y * 5);
    },
    // The current image has already been warped. Draw here to alter complete frames.
    draw(ctx, controls) {
        if (!controls.routes.grain)
            return;
        ctx.strokeStyle = 'rgba(220,211,189,' + 0.3 * controls.routes.grain + ')';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        for (let y = 2; y < ctx.canvas.height; y += 7) {
            ctx.moveTo(0, y);
            ctx.lineTo(ctx.canvas.width, y);
        }
        ctx.stroke();
    },
};
