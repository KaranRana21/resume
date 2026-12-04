# Karan Rana portfolio

The portfolio is a single dark installation. A fixed WebGL sculpture shares the screen with a scrollable editorial index. The geometry stretches and its shader changes color at each chapter. Drag and keyboard rotation remain available between chapters.

Project summaries open in place. Work, experience, skills, and contact use native anchors and ordinary document scrolling. The mobile composition places the scene above the introduction and gives the chapter text an opaque reading surface. Reduced motion disables scroll-driven rotation and easing. The sculpture has a still fallback for unavailable WebGL and data saver.

Scroll interpolates the camera, axial mesh twist, and spectral lighting between chapter poses. Drag rotation composes with the scroll pose. A CSS orbital field follows the chapter palette and remains visible in the still fallback.

X-ray draws translucent wire edges from the live mesh. When WebGL cannot start, a Canvas 2D projection keeps the wireframe, chapter morphs, and rotation available. Reset restores the current chapter pose.

Disperse separates the sculpture at 16 mesh seams in both WebGL and Canvas 2D, while scroll and rotation keep working. Reassemble restores the continuous mesh. Reduced motion switches states immediately.
