import {
  BackgroundProcessor,
  type BackgroundProcessorWrapper,
} from '@livekit/track-processors';

export const STUDIO_BLUR_RADIUS = 18;

/**
 * Creates a smooth, GPU-accelerated background blur processor with:
 * - soft alpha edge blending (reduces harsh hair/shoulder cutouts)
 * - temporal smoothing (eliminates frame-to-frame edge flicker)
 * - tuned alpha range & creamy depth-of-field blur radius
 */
export function createStudioBlurProcessor(): BackgroundProcessorWrapper {
  return BackgroundProcessor({
    mode: 'background-blur',
    blurRadius: STUDIO_BLUR_RADIUS,
    maskBlending: 'alpha',
    temporalSmoothing: true,
    alphaRange: [0.15, 0.85],
    segmenterOptions: {
      delegate: 'GPU',
    },
  });
}
