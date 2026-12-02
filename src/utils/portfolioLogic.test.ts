import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import {
  ABOUT_STORY_PARAGRAPHS,
  DAILY_TOOL_STACK,
  EDUCATION_ITEMS,
  EXPERIENCE_ROLES,
  EXPERIENCE_SKILLS,
  getFullAboutText,
  getTldrAboutText,
  HERO_PORTRAIT_SRC,
  MULTILINGUAL_GREETINGS,
  NAV_LINKS,
  PORTFOLIO_COPY,
  SELECTED_WORK_PROJECTS,
} from '../config/portfolio';
import { IMAGE_MANIFEST } from '../generated/imageManifest';
import {
  isAssetDecoded,
  isSaveDataEnabled,
  markAssetDecoded,
  resolveOptimalImageUrl,
  selectCandidateVariant,
} from './imagePreloader';
import {
  createInitialTypewriterState,
  getCurrentDisplayText,
  getNextDelayMs,
  segmentGraphemes,
  stepTypewriterState,
} from './typewriter';
import {
  computeNavbarHideState,
  computeNavbarHideStateFromIntent,
  computeNavbarWidthPx,
  computeSmoothNavbarProgressStep,
  computeSmoothScrollStep,
  computeSyncedNavbarProgress,
  createInitialNavbarHideState,
  easeNavbarProgress,
  formatISTTime,
  NAVBAR_WIDTHS,
  SYNCED_NAVBAR_CONFIG,
  syncNavbarHideStateProgrammatic,
} from './navbarState';
import {
  computePolaroidTransform,
  isPolaroidSettled,
  lerpPolaroidTransform,
  POLAROID_DEFAULTS,
} from './polaroidPhysics';
import {
  evaluateFigmaTimeline,
  getSayHiHoverPoint,
  TIMELINE_SEGMENTS,
  TOTAL_CYCLE_DURATION_MS,
  type HeroCursorAnchors,
} from './figmaCursorTimeline';
import {
  buildPhotoWallLayout,
  getPhotoWallNote,
  getPhotoWallTilePhotoIndex,
  OTHER_WORLD_COPY,
  PHOTO_WALL_CONFIG,
  PHOTO_WALL_IMAGES,
  PHOTO_WALL_NOTES,
} from '../config/hobbies';
import {
  computeAboutCardStageFrame,
  computeOtherWorldScrollProgress,
  computeOtherWorldZoomFrame,
  computePhotoWallFrostState,
  computePhotoWallGrid,
  computePhotoWallZoomProgress,
  computePortalExitWidth,
  computeRestingDeskViewBox,
  computeTriggeredOtherWorldFrame,
  DESK_SVG_METRICS,
  formatSvgViewBox,
  getNextTriggerStep,
  isOtherWorldStageLocked,
  isPhotoWallHoverEnabled,
} from './otherWorldTimeline';
import {
  computeLabelSplitX,
  computeWipeCellBlack,
  easeWipeProgress,
  generateShimmerSpecks,
  PIXEL_WIPE_CONFIG,
  SHIMMER_SPECK_SHADES,
  stepShimmerSpecks,
} from './pixelWipeEffect';
import {
  computeEdgeHoverSide,
  computeSectionScrollY,
  createCaseStudyRoute,
  extractCaseStudyId,
  getAdjacentRoutes,
  getRevealDelaySec,
  getRoutePath,
  getSectionScrollOffsetPx,
  isCaseStudyRoute,
  isCmsRoute,
  PAGE_TRANSITION_TIMING,
  parseAppRouteFromLocation,
  parseRouteFromLocation,
  PORTFOLIO_ROUTES,
  resolveAboutNavAction,
  SELECTED_WORK_SCROLL_OFFSET_PX,
} from './pageTransition';
import {
  CMS_LONG_PRESS_DURATION_MS,
  CMS_LONG_PRESS_MAX_BLUR_VH,
  CMS_ROUTE_PATH,
  computeLongPressBlurHeightVh,
  computeLongPressProgress,
  shouldCancelLongPress,
} from './cmsTrigger';
import {
  createSignedSessionToken,
  hashPasswordScrypt,
  isSameOriginRequest,
  timingSafeStringEqual,
  verifyPasswordScrypt,
  verifySignedSessionToken,
} from '../server/cmsAuth';
import {
  decodeImageDataUrl,
  isValidPhotoWallFilename,
  parsePhotoWallAltsFromSource,
  parsePhotoWallNotesFromSource,
  readHeroMetadataFromPortfolioSource,
  readProjectMetadataFromPortfolioSource,
  removePhotoWallAltAtIndex,
  removePhotoWallNoteAtIndex,
  resolveConfinedChild,
  updateHeroMetadataInSource,
  updatePhotoWallMetadataInSource,
  updateProjectMetadataInSource,
} from '../server/cmsAssets';
import {
  derivePhotoWallHoverFilename,
  derivePhotoWallThumbFilename,
  encodePhotoWallDualCopy,
  isValidPhotoWallHoverFilename,
  isValidPhotoWallThumbFilename,
  PHOTO_WALL_THUMB_MAX_BYTES,
  PHOTO_WALL_THUMB_PX,
  syncPhotoWallDualCopiesOnDisk,
} from '../server/photoWallProcessor';
import {
  aggregateAnalyticsReport,
  classifyReferrerSource,
  detectDeviceCategory,
  resolveCountryFromHeadersOrTimezone,
  sanitizePagePath,
  type StoredAnalyticsEvent,
} from '../server/cmsAnalytics';
import {
  computeSnakeTickMs,
  createInitialSnakeState,
  isOppositeDirection,
  queueSnakeDirection,
  SNAKE_GAME_CONFIG,
  stepSnakeState,
  type SnakeGameState,
} from './snakeGame';
import {
  computeGhostPieceY,
  computeTetrisTickMs,
  createEmptyTetrisBoard,
  createInitialTetrisState,
  getActivePieceCells,
  hardDropTetrisPiece,
  moveTetrisPiece,
  rotateTetrisPiece,
  startTetrisGame,
  stepTetrisState,
  TETRIS_GAME_CONFIG,
  type TetrisGameState,
} from './tetrisGame';
import { computeCvDrawerWidthPx, CV_DRAWER_SIZING } from './cvDrawer';
import {
  canTriggerCvPrint,
  computeThermalFeedProgress,
  CV_PRINTER_TIMING,
  CV_PRINTER_TOTAL_DURATION_MS,
  evaluateCvPrinterFrame,
  shouldTriggerCvDownload,
} from './cvPrinter';
import {
  buildPrinterSoundSchedule,
  computeSoundMasterGain,
  CV_PRINTER_AUDIO_GAIN,
} from './cvPrinterAudio';
import {
  computePhotoZoomCursorTarget,
  createRestingPhotoZoomCursorState,
  isIntentionalPointerMove,
  isPhotoZoomCursorSettled,
  lerpPhotoZoomCursorState,
  PHOTO_WALL_ZOOM_MOTION,
  shouldAcceptIntentionalHover,
} from './photoWallZoomPhysics';
import {
  buildWaterBubbleParams,
  WATER_BUBBLE_AUDIO_CONFIG,
} from './photoWallBubbleAudio';

test('MULTILINGUAL_GREETINGS, NAV_LINKS, and contact details match requested configuration', () => {
  const texts = MULTILINGUAL_GREETINGS.map((g) => g.text);
  assert.deepEqual(texts, [
    'Hello',
    'Hola',
    'Olá',
    'Ciao',
    'Hallo',
    'Bonjour',
    'வணக்கம்',
    'こんにちは',
    'നമസ്കാരം',
    'ನಮಸ್ಕಾರ',
    'नमस्ते',
    'నమస్కారం',
  ]);
  const tamil = MULTILINGUAL_GREETINGS.find((g) => g.text === 'வணக்கம்');
  const hindi = MULTILINGUAL_GREETINGS.find((g) => g.text === 'नमस्ते');
  const portuguese = MULTILINGUAL_GREETINGS.find((g) => g.text === 'Olá');
  assert.equal(tamil?.englishVersion, 'vanakkam');
  assert.equal(hindi?.englishVersion, 'namaste');
  assert.equal(portuguese?.englishVersion, 'ola');
  assert.ok(MULTILINGUAL_GREETINGS.every((g) => g.englishVersion.length > 0));
  assert.deepEqual(
    NAV_LINKS.map((l) => l.label),
    ['Work', 'About', 'Playground'],
  );
  assert.equal(NAV_LINKS.find((l) => l.id === 'about')?.href, '#other-world');
  assert.equal(PORTFOLIO_COPY.brandName, 'Karke');
  assert.equal(PORTFOLIO_COPY.nameHeading, 'I am Karthikeyan');
  assert.equal(PORTFOLIO_COPY.contactEmail, 'karthikramesh.work@gmail.com');
  assert.equal(PORTFOLIO_COPY.linkedinUrl, 'https://www.linkedin.com/in/karke');
  assert.equal(PORTFOLIO_COPY.behanceUrl, 'https://www.behance.net/karthikeyan_ramesh');
  assert.equal(PORTFOLIO_COPY.whatsappUrl, 'https://wa.me/919498875422');
  assert.equal(PORTFOLIO_COPY.contactPhoneHref, 'tel:+919498875422');
  assert.equal(PORTFOLIO_COPY.resumePdfUrl, '/assets/aistudio/Karthikeyan_resume_badf8dc1.pdf');
  assert.equal(PORTFOLIO_COPY.resumeDownloadName, 'Karthikeyan_Ramesh_Resume.pdf');
});

test('segmentGraphemes keeps Indic combining marks intact without splitting clusters', () => {
  // Tamil 'வணக்கம்' has 7 code points including virama combining mark on 'க்' & 'ம்'
  const tamilClusters = segmentGraphemes('வணக்கம்');
  assert.equal(tamilClusters.join(''), 'வணக்கம்');
  assert.ok(tamilClusters.length < 'வணக்கம்'.length, 'Tamil should group combining marks into visual clusters');

  // Hindi 'नमस्ते' combines 'स्' + 'ते'
  const hindiClusters = segmentGraphemes('नमस्ते');
  assert.equal(hindiClusters.join(''), 'नमस्ते');
  assert.ok(hindiClusters.length < 'नमस्ते'.length, 'Hindi should group combining marks into visual clusters');

  // Malayalam, Kannada, Telugu round-trip losslessly
  for (const sample of ['നമസ്കാരം', 'ನಮಸ್ಕಾರ', 'నమస్కారం']) {
    const clusters = segmentGraphemes(sample);
    assert.equal(clusters.join(''), sample);
    assert.ok(clusters.length > 0);
  }
});

test('typewriter state machine cycles cleanly from Hello through Guten Tag and loops back', () => {
  const words = MULTILINGUAL_GREETINGS.map((g) => g.text);
  let state = createInitialTypewriterState(false);

  // Type 'Hello' (5 graphemes)
  for (let i = 0; i < 5; i++) {
    state = stepTypewriterState(words, state);
  }
  assert.equal(getCurrentDisplayText(words, state), 'Hello');
  assert.equal(state.phase, 'pausing');
  assert.ok(getNextDelayMs(state.phase) > getNextDelayMs('typing'));

  // Pause -> deleting
  state = stepTypewriterState(words, state);
  assert.equal(state.phase, 'deleting');

  // Delete 5 chars -> switching
  for (let i = 0; i < 5; i++) {
    state = stepTypewriterState(words, state);
  }
  assert.equal(getCurrentDisplayText(words, state), '');
  assert.equal(state.phase, 'switching');

  // Switch -> wordIndex 1 (வணக்கம்)
  state = stepTypewriterState(words, state);
  assert.equal(state.wordIndex, 1);
  assert.equal(state.phase, 'typing');

  // Wrapping from last greeting ('Guten Tag', index 9) back to 0 ('Hello')
  const wrapState = stepTypewriterState(words, {
    wordIndex: words.length - 1,
    charCount: 0,
    phase: 'switching',
  });
  assert.equal(wrapState.wordIndex, 0);
  assert.equal(wrapState.phase, 'typing');
});

test('Smooth scroll and secondary navbar damping respond briskly and settle cleanly', () => {
  const step1 = computeSmoothScrollStep(0, 300, 16.667);
  // Responsive damping (~14% per 60fps frame) feels crisp while keeping smooth inertia
  assert.ok(step1.nextY >= 30 && step1.nextY <= 70, `Expected responsive single-frame scroll step, got ${step1.nextY}`);
  assert.equal(step1.settled, false);

  const settledStep = computeSmoothScrollStep(299.8, 300, 16.667);
  assert.equal(settledStep.nextY, 300);
  assert.equal(settledStep.settled, true);

  const navStep1 = computeSmoothNavbarProgressStep(0, 1, 16.667);
  assert.ok(navStep1.nextProgress >= 0.08 && navStep1.nextProgress <= 0.2, `Expected responsive navbar frame step, got ${navStep1.nextProgress}`);
  assert.equal(navStep1.settled, false);

  const navSettled = computeSmoothNavbarProgressStep(0.9995, 1, 16.667);
  assert.equal(navSettled.nextProgress, 1);
  assert.equal(navSettled.settled, true);
});

test('Synced navbar width has exact +100px relaxed default space and smooth sine easing', () => {
  assert.equal(NAVBAR_WIDTHS.expandedPx - NAVBAR_WIDTHS.compactPx, 100);
  assert.ok(NAVBAR_WIDTHS.expandedPx < 1000, 'Removed 1000px max-width cap');
  assert.equal(easeNavbarProgress(0), 0);
  assert.ok(Math.abs(easeNavbarProgress(0.5) - 0.5) < 1e-12);
  assert.equal(easeNavbarProgress(1), 1);

  // Expanded at top (progress = 0)
  let progress = computeSyncedNavbarProgress(0, 0, 0);
  assert.equal(progress, 0);
  assert.equal(computeNavbarWidthPx(progress), NAVBAR_WIDTHS.expandedPx);

  // Halfway down travel range -> smoothly halfway shrunk (+50px)
  const halfTravel = SYNCED_NAVBAR_CONFIG.travelRangePx / 2;
  progress = computeSyncedNavbarProgress(progress, halfTravel, 0);
  assert.equal(progress, 0.5);
  assert.equal(computeNavbarWidthPx(progress), NAVBAR_WIDTHS.compactPx + 50);

  // Full travel range down -> fully compact (progress = 1)
  progress = computeSyncedNavbarProgress(progress, SYNCED_NAVBAR_CONFIG.travelRangePx, halfTravel);
  assert.equal(progress, 1);
  assert.equal(computeNavbarWidthPx(progress), NAVBAR_WIDTHS.compactPx);

  // Scrolling up mid-page smoothly expands width back in sync
  progress = computeSyncedNavbarProgress(progress, 340, 340 + halfTravel);
  assert.equal(progress, 0.5);
  assert.equal(computeNavbarWidthPx(progress), NAVBAR_WIDTHS.compactPx + 50);

  // Returning to top forces progress back to 0 (fully expanded)
  progress = computeSyncedNavbarProgress(progress, 4, 340);
  assert.equal(progress, 0);
  assert.equal(computeNavbarWidthPx(progress), NAVBAR_WIDTHS.expandedPx);
});

test('Navbar hides smoothly upon reaching #other-world and returns on scroll up', () => {
  let state = createInitialNavbarHideState(0);

  // Above #other-world -> always visible
  state = computeNavbarHideState(state, 1200, 600);
  assert.equal(state.hidden, false);
  assert.equal(state.wasInHideZone, false);

  // Reaches #other-world -> immediately hides above viewport
  state = computeNavbarHideState(state, 2400, 80);
  assert.equal(state.hidden, true);
  assert.equal(state.wasInHideZone, true);

  // Continuing downward inside #other-world -> stays hidden
  state = computeNavbarHideState(state, 2800, -320);
  assert.equal(state.hidden, true);

  // Tiny jitter upward (< 8px) -> does not flicker open
  state = computeNavbarHideState(state, 2796, -316);
  assert.equal(state.hidden, true);

  // Deliberate scroll up (>= 8px) -> brings navbar smoothly back down
  state = computeNavbarHideState(state, 2784, -304);
  assert.equal(state.hidden, false);

  // Scrolling down again (>= 8px) while inside #other-world -> hides again
  state = computeNavbarHideState(state, 2804, -324);
  assert.equal(state.hidden, true);

  // Programmatic section-lock snap-back (smaller scrollY) must NEVER falsely reveal the navbar
  state = syncNavbarHideStateProgrammatic(state, 2770, 0);
  assert.equal(state.hidden, true);
  assert.equal(state.lastScrollY, 2770);

  // Intercepted upward scroll inside locked #other-world brings navbar smoothly down
  state = computeNavbarHideStateFromIntent(state, 2770, 0, 'up');
  assert.equal(state.hidden, false);
  assert.equal(state.wasInHideZone, true);

  // Intercepted downward scroll inside locked #other-world hides navbar again
  state = computeNavbarHideStateFromIntent(state, 2770, 0, 'down');
  assert.equal(state.hidden, true);

  // Scrolling back above #other-world -> always visible again
  state = computeNavbarHideState(state, 1800, 420);
  assert.equal(state.hidden, false);
  assert.equal(state.wasInHideZone, false);
});

test('Polaroid transform keeps rotation constant on hover and applies subtle parallax + smooth lerp', () => {
  const rest = computePolaroidTransform(false, 0.5, -0.5, false);
  assert.equal(rest.rotateZ, POLAROID_DEFAULTS.restingRotationDeg);
  assert.equal(rest.frameOffsetX, 0);
  assert.equal(rest.frameOffsetY, 0);
  assert.equal(rest.translateY, 0);

  const hoverRightTop = computePolaroidTransform(true, 1.8, -2.5, false);
  assert.equal(hoverRightTop.rotateZ, POLAROID_DEFAULTS.restingRotationDeg);
  assert.equal(hoverRightTop.frameOffsetX, POLAROID_DEFAULTS.maxFrameParallaxPx);
  assert.equal(hoverRightTop.frameOffsetY, -POLAROID_DEFAULTS.maxFrameParallaxPx);
  assert.equal(hoverRightTop.translateY, POLAROID_DEFAULTS.hoverLiftPx);
  assert.equal(hoverRightTop.imageOffsetX, -POLAROID_DEFAULTS.maxImageParallaxPx);
  assert.equal(hoverRightTop.imageOffsetY, POLAROID_DEFAULTS.maxImageParallaxPx);

  const mid = lerpPolaroidTransform(rest, hoverRightTop, 0.5);
  assert.equal(mid.rotateZ, POLAROID_DEFAULTS.restingRotationDeg);
  assert.equal(mid.frameOffsetX, POLAROID_DEFAULTS.maxFrameParallaxPx / 2);
  assert.equal(isPolaroidSettled(mid, hoverRightTop), false);
  assert.equal(isPolaroidSettled(hoverRightTop, hoverRightTop), true);

  const reduced = computePolaroidTransform(true, 1, 1, true);
  assert.equal(reduced.rotateZ, POLAROID_DEFAULTS.restingRotationDeg);
  assert.equal(reduced.frameOffsetX, 0);
  assert.equal(reduced.imageOffsetX, 0);
  assert.equal(reduced.scale, 1);
});

test('formatISTTime converts UTC timestamp cleanly to Asia/Kolkata HH:MM', () => {
  // 2026-11-18T06:41:00Z is 12:11 IST (+05:30)
  const sampleDate = new Date('2026-11-18T06:41:00.000Z');
  assert.equal(formatISTTime(sampleDate), '12:11');
});

test('Figma cursor timeline highlights role, pauses 1s near Say hi, and double-clicks Polaroid', () => {
  const anchors: HeroCursorAnchors = {
    roleRect: { left: 160, top: 380, width: 250, height: 28 },
    sayHiRect: { left: 160, top: 530, width: 176, height: 54 },
    polaroidCaptionRect: { left: 840, top: 610, width: 90, height: 24 },
    containerWidth: 1440,
    containerHeight: 820,
  };

  // Verify Step 2 hover is exactly 1000ms and Step 3 double-click interval is 150-250ms
  const hoverSeg = TIMELINE_SEGMENTS.find((s) => s.phase === 'step2-hover');
  const click1Seg = TIMELINE_SEGMENTS.find((s) => s.phase === 'step3-click1');
  assert.equal(hoverSeg?.durationMs, 1000);
  assert.ok(click1Seg && click1Seg.durationMs >= 150 && click1Seg.durationMs <= 250);

  const phaseMidMs = (phaseName: string): number => {
    let acc = 0;
    for (const seg of TIMELINE_SEGMENTS) {
      if (seg.phase === phaseName) return acc + seg.durationMs * 0.5;
      acc += seg.durationMs;
    }
    throw new Error(`Unknown phase: ${phaseName}`);
  };

  // Step 1: Role highlight drags progressively
  const dragMid = evaluateFigmaTimeline(phaseMidMs('step1-drag'), anchors);
  assert.equal(dragMid.phase, 'step1-drag');
  assert.ok(dragMid.roleHighlightProgress > 0.3 && dragMid.roleHighlightProgress < 0.7);
  assert.equal(dragMid.roleHighlightOpacity, 1);
  assert.equal(dragMid.polaroidSelected, false);

  // Step 2: Simply pauses near "Say hi" for 1s without pressing/drawing
  const hoverMid = evaluateFigmaTimeline(phaseMidMs('step2-hover'), anchors);
  const hoverAnchor = getSayHiHoverPoint(anchors.sayHiRect);
  assert.equal(hoverMid.phase, 'step2-hover');
  assert.equal(hoverMid.isPressing, false);
  assert.equal(hoverMid.roleHighlightOpacity, 0);
  assert.ok(Math.hypot(hoverMid.cursor.x - hoverAnchor.x, hoverMid.cursor.y - hoverAnchor.y) < 5);

  // Step 3: Two distinct clicks trigger Polaroid layer selection
  const click1 = evaluateFigmaTimeline(phaseMidMs('step3-click1'), anchors);
  const click2 = evaluateFigmaTimeline(phaseMidMs('step3-click2'), anchors);
  assert.equal(click1.clickPulseId, 1);
  assert.equal(click1.polaroidSelected, false);
  assert.equal(click2.clickPulseId, 2);
  assert.equal(click2.polaroidSelected, true);

  // Seamless loop: elapsedMs === TOTAL_CYCLE_DURATION_MS wraps cleanly to start
  const startFrame = evaluateFigmaTimeline(0, anchors);
  const wrappedFrame = evaluateFigmaTimeline(TOTAL_CYCLE_DURATION_MS, anchors);
  assert.equal(wrappedFrame.phase, startFrame.phase);
  assert.deepEqual(wrappedFrame.cursor, startFrame.cursor);
});

test('About Story & TL;DR paragraphs preserve full narrative and exact TL;DR highlights', () => {
  assert.equal(ABOUT_STORY_PARAGRAPHS.length, 5);
  const fullStory = getFullAboutText();
  assert.ok(fullStory.startsWith('It all started in 2015, when my dad bought our first Android phone.'));
  assert.ok(fullStory.includes('Photoshop competition despite knowing little more than the Pen Tool'));
  assert.ok(fullStory.includes('join Sciflare as a UI UX Designer.'));
  assert.ok(fullStory.endsWith('customizing Android phones as a kid.'));

  const tldr = getTldrAboutText();
  assert.ok(tldr.includes('I was just a curious kid who went down a rabbit hole of apps'));
  assert.ok(tldr.includes('Looking back, I was probably doing UI exploration before I even knew what UI was.'));
  assert.ok(tldr.includes('I realized that building digital products combined everything I loved: how things work, how they look, and how they make people feel.'));
  assert.ok(tldr.includes('That realization eventually led me to switch careers and join Sciflare as a UI UX Designer.'));
  assert.equal(tldr.includes('Photoshop competition'), false);
  assert.equal(tldr.includes('DDC as a UI Developer'), false);
});

test('SELECTED_WORK_PROJECTS provides 4 authentic projects with complete case study details', () => {
  assert.equal(SELECTED_WORK_PROJECTS.length, 4);
  const ids = new Set(SELECTED_WORK_PROJECTS.map((p) => p.id));
  assert.equal(ids.size, 4);

  assert.deepEqual(
    SELECTED_WORK_PROJECTS.map((p) => p.company),
    ['AISLEMATE', 'SCIFLARE', 'INVICTUS11', 'DEDUCTIVECLOUDS'],
  );

  for (const project of SELECTED_WORK_PROJECTS) {
    assert.ok(project.displayName.length > 0);
    assert.ok(project.title.length > 10);
    assert.ok(project.summary.length > 40);
    assert.ok(project.highlightBadge.length > 5);
    assert.equal(project.badges.length, 2);
    assert.ok(project.ctaLabel.length > 0);
    assert.ok(project.eyebrow.length > 0);
    assert.ok(project.subtitle.length > 10);
    assert.ok(project.team.length > 3);
    assert.ok(project.caseStudyPoints.length >= 3);
    assert.ok(project.deliverables.length >= 2);
  }
});

test('Other World zooms through monitor square window into full-screen 100x100 photo wall carousel', () => {
  // Resting viewBox stays centered on the hand-drawn desk with no zoom distortion
  const restBox = computeRestingDeskViewBox(1440, 900);
  const centerX = restBox.x + restBox.width / 2;
  const centerY = restBox.y + restBox.height / 2;
  assert.ok(Math.abs(centerX - DESK_SVG_METRICS.deskCenterX) < 1e-6);
  assert.ok(Math.abs(centerY - DESK_SVG_METRICS.deskCenterY) < 1e-6);
  assert.ok(restBox.width > DESK_SVG_METRICS.fullWidth);

  // Scroll progress clamps cleanly across 310svh runway (210svh = 1890px at 900px vh)
  assert.equal(computeOtherWorldScrollProgress(200, 2790, 900), 0);
  assert.equal(computeOtherWorldScrollProgress(0, 2790, 900), 0);
  assert.ok(Math.abs(computeOtherWorldScrollProgress(-945, 2790, 900) - 0.5) < 1e-6);
  assert.equal(computeOtherWorldScrollProgress(-1890, 2790, 900), 1);
  assert.equal(computeOtherWorldScrollProgress(-2400, 2790, 900), 1);
  assert.equal(computeOtherWorldScrollProgress(Number.NaN, 2790, 900), 0);

  // Start state: resting desk sketch with paper veil covering window and photo wall hidden
  const startFrame = computeOtherWorldZoomFrame(0, 1440, 900);
  assert.equal(startFrame.phase, 'zoom');
  assert.equal(startFrame.sceneTextOpacity, 1);
  assert.equal(startFrame.windowVeilOpacity, 1);
  assert.equal(startFrame.deskOpacity, 1);
  assert.equal(startFrame.photoWallOpacity, 0);
  assert.equal(formatSvgViewBox(startFrame.viewBox), formatSvgViewBox(restBox));

  // Early scroll (p = 0.14): zero early sideways drift and headlines remain 100% readable
  const earlyFrame = computeOtherWorldZoomFrame(0.14, 1440, 900);
  const earlyCenterX = earlyFrame.viewBox.x + earlyFrame.viewBox.width / 2;
  const deskScreenDriftAtEarly = Math.abs(
    (DESK_SVG_METRICS.deskCenterX - earlyCenterX) / earlyFrame.viewBox.width,
  );
  assert.equal(earlyFrame.sceneTextOpacity, 1);
  assert.ok(deskScreenDriftAtEarly < 0.005, `Expected near-zero early drift, got ${deskScreenDriftAtEarly}`);

  // Mid-portal (p = 0.45): veil has lifted so live moving photo wall peeks through the square window
  const portalFrame = computeOtherWorldZoomFrame(0.45, 1440, 900);
  assert.equal(portalFrame.phase, 'portal');
  assert.equal(portalFrame.sceneTextOpacity, 0);
  assert.equal(portalFrame.windowVeilOpacity, 0);
  assert.equal(portalFrame.deskOpacity, 1);
  assert.equal(portalFrame.photoWallOpacity, 1);

  // Portal exit clears all 4 viewport corners inside the rounded square window on both desktop & mobile
  const desktopExitW = computePortalExitWidth(1440, 900);
  assert.ok(desktopExitW <= DESK_SVG_METRICS.portalClearMaxWidth);
  assert.ok(desktopExitW / (1440 / 900) <= DESK_SVG_METRICS.portalClearMaxHeight + 1e-6);

  const mobileExitW = computePortalExitWidth(390, 844);
  assert.ok(mobileExitW <= DESK_SVG_METRICS.portalClearMaxWidth);
  assert.ok(mobileExitW / (390 / 844) <= DESK_SVG_METRICS.portalClearMaxHeight + 1e-6);

  // Full photo wall stage (p = 1.0): desk dissolved cleanly, full-screen photo wall at scale 1
  const wallFrame = computeOtherWorldZoomFrame(1, 1440, 900);
  assert.equal(wallFrame.phase, 'wall');
  assert.equal(wallFrame.deskOpacity, 0);
  assert.equal(wallFrame.photoWallOpacity, 1);
  assert.equal(wallFrame.photoWallScale, 1);

  // Photo wall fills full 1440x900 viewport with 100+ 100x100 solid grey tiles
  assert.equal(PHOTO_WALL_CONFIG.tileSizePx, 100);
  assert.equal(PHOTO_WALL_CONFIG.placeholderColor, '#D4D4D8');
  const grid = computePhotoWallGrid(1440, 900, PHOTO_WALL_CONFIG.tileSizePx, PHOTO_WALL_CONFIG.gapPx);
  assert.ok(grid.visibleTileCount >= 100, `Expected 100+ visible tiles on desktop, got ${grid.visibleTileCount}`);
  assert.ok(grid.colsPerLoop * grid.pitchPx > 1440);
  assert.ok(grid.rows * grid.pitchPx > 900);

  // Exact copy preserved for Welcome to my other world lockup
  assert.equal(OTHER_WORLD_COPY.leftLine1, 'Welcome');
  assert.equal(OTHER_WORLD_COPY.rightLine1, 'to my');
  assert.equal(OTHER_WORLD_COPY.leftLine2, 'other');
  assert.equal(OTHER_WORLD_COPY.rightLine2, 'world');
  assert.equal(OTHER_WORLD_COPY.leftSubtitle, 'Off the screen,');
  assert.equal(OTHER_WORLD_COPY.rightSubtitle, 'still very much me');
});

test('PixelWipeEffect sweeps crisp Bayer dither left-to-right, reverses right-to-left, and generates sparse top/right specks', () => {
  const totalCols = 36;
  const totalRows = 8;

  // Progress 0: 100% light grey
  for (let r = 0; r < totalRows; r++) {
    for (let c = 0; c < totalCols; c++) {
      assert.equal(computeWipeCellBlack(c, r, 0, totalCols), false);
    }
  }

  // Progress 1: 100% black
  for (let r = 0; r < totalRows; r++) {
    for (let c = 0; c < totalCols; c++) {
      assert.equal(computeWipeCellBlack(c, r, 1, totalCols), true);
    }
  }

  // Mid-wipe (progress = 0.5): left edge solid black, right edge solid light grey, middle band dithered
  assert.equal(computeWipeCellBlack(0, 0, 0.5, totalCols), true);
  assert.equal(computeWipeCellBlack(totalCols - 1, 0, 0.5, totalCols), false);

  let blackInMidBand = 0;
  let greyInMidBand = 0;
  const midStart = Math.floor(totalCols / 2) - 2;
  for (let r = 0; r < totalRows; r++) {
    for (let c = midStart; c < midStart + 4; c++) {
      if (computeWipeCellBlack(c, r, 0.5, totalCols)) {
        blackInMidBand++;
      } else {
        greyInMidBand++;
      }
    }
  }
  assert.ok(blackInMidBand > 0 && greyInMidBand > 0, 'Leading band must contain alternating black and grey cells');

  // Reverse wipe (progress decreasing from 1 -> 0.85): right side clears to light grey before left side
  assert.equal(computeWipeCellBlack(0, 0, 0.85, totalCols), true);
  let rightSideGreyCount = 0;
  for (let r = 0; r < totalRows; r++) {
    if (!computeWipeCellBlack(totalCols - 1, r, 0.85, totalCols)) {
      rightSideGreyCount++;
    }
  }
  assert.ok(rightSideGreyCount > 0, 'Right-to-left reverse wipe must clear rightmost column first');

  // Smooth symmetric wipe easing curve
  assert.equal(easeWipeProgress(0), 0);
  assert.ok(Math.abs(easeWipeProgress(0.5) - 0.5) < 1e-12);
  assert.equal(easeWipeProgress(1), 1);
  assert.ok(easeWipeProgress(0.25) < 0.25 && easeWipeProgress(0.75) > 0.75);

  // Label split X tracks smoothly across button width at crisp integer pixel positions
  assert.equal(computeLabelSplitX(0, 180), 0);
  assert.equal(computeLabelSplitX(1, 180), 180);
  const midSplit = computeLabelSplitX(0.5, 180);
  assert.ok(midSplit > 60 && midSplit < 120);
  assert.ok(Number.isInteger(midSplit));

  // Shimmer specks: 15-25 specks, strictly monochrome shades, majority in top/right zones
  let seed = 42;
  const seededRng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const specks = generateShimmerSpecks(180, 44, PIXEL_WIPE_CONFIG.speckSizePx, seededRng);
  assert.ok(specks.length >= 15 && specks.length <= 25, `Expected 15-25 specks, got ${specks.length}`);
  assert.ok(specks.every((s) => (SHIMMER_SPECK_SHADES as readonly string[]).includes(s.color)));
  const edgeSpecks = specks.filter((s) => s.zone === 'top' || s.zone === 'right').length;
  assert.ok(edgeSpecks > specks.length * 0.5, 'Majority of static specks should sit near top and right edges');

  // Stepped twinkle updates positions while staying in 15-25 range
  const stepped = stepShimmerSpecks(specks, 180, 44, PIXEL_WIPE_CONFIG.speckSizePx, seededRng);
  assert.ok(stepped.length >= 15 && stepped.length <= 25);
});

test('Page transition timing, staggered blur-in delays, cyclic routes, and edge arrows match specification', () => {
  // Slower, smoother 4-phase sequence (~2.14s) with 0.80 card scale and 24px radius
  assert.ok(
    PAGE_TRANSITION_TIMING.totalDurationMs >= 1900 &&
      PAGE_TRANSITION_TIMING.totalDurationMs <= 2400,
  );
  assert.equal(
    PAGE_TRANSITION_TIMING.phase4StartMs + PAGE_TRANSITION_TIMING.phase4DurationMs,
    PAGE_TRANSITION_TIMING.totalDurationMs,
  );
  assert.equal(PAGE_TRANSITION_TIMING.scaledCardScale, 0.8);
  assert.equal(PAGE_TRANSITION_TIMING.scaledCardRadiusPx, 24);
  assert.equal(PAGE_TRANSITION_TIMING.reducedCrossfadeMs, 200);

  // Smooth overlap between Phase 1 -> Phase 2 and Phase 2 -> Phase 3
  assert.ok(
    PAGE_TRANSITION_TIMING.phase2StartMs <= PAGE_TRANSITION_TIMING.phase1DurationMs,
  );
  const phase2End =
    PAGE_TRANSITION_TIMING.phase2StartMs + PAGE_TRANSITION_TIMING.phase2DurationMs;
  assert.ok(PAGE_TRANSITION_TIMING.phase3StartMs < phase2End);
  assert.ok(
    PAGE_TRANSITION_TIMING.phase3StaggerMs >= 50 &&
      PAGE_TRANSITION_TIMING.phase3StaggerMs <= 90,
  );
  assert.ok(getRevealDelaySec(1) > getRevealDelaySec(0));
  assert.ok(
    Math.abs(
      (getRevealDelaySec(2) - getRevealDelaySec(1)) * 1000 -
        PAGE_TRANSITION_TIMING.phase3StaggerMs,
    ) < 1e-6,
  );

  // Cyclic prev/next routes across top-level pages (separate About page removed; About jumps into #other-world)
  assert.equal(PORTFOLIO_ROUTES.length, 2);
  assert.equal(getAdjacentRoutes('work').next.id, 'workflow');
  assert.equal(getAdjacentRoutes('work').prev.id, 'workflow');
  assert.equal(getAdjacentRoutes('workflow').next.id, 'work');
  assert.equal(getAdjacentRoutes('workflow').prev.id, 'work');
  assert.equal(parseRouteFromLocation('/about'), 'work');
  assert.equal(parseRouteFromLocation('/playground'), 'workflow');
  assert.equal(parseRouteFromLocation('/workflow'), 'workflow');
  assert.equal(parseRouteFromLocation('/'), 'work');

  // Clicking "About" on nav moves to #other-world and triggers the zoom animation
  assert.deepEqual(resolveAboutNavAction('work'), {
    type: 'scroll-and-zoom-other-world',
  });
  assert.deepEqual(resolveAboutNavAction('workflow'), {
    type: 'navigate-and-zoom-other-world',
    targetRoute: 'work',
    targetSectionId: 'other-world',
  });
  assert.deepEqual(resolveAboutNavAction(createCaseStudyRoute('getset11')), {
    type: 'navigate-and-zoom-other-world',
    targetRoute: 'work',
    targetSectionId: 'other-world',
  });

  // Case study full-page route round-trip
  const csRoute = createCaseStudyRoute('getset11');
  assert.equal(isCaseStudyRoute(csRoute), true);
  assert.equal(extractCaseStudyId(csRoute), 'getset11');
  assert.equal(getRoutePath(csRoute), '/work/getset11');
  assert.equal(
    parseAppRouteFromLocation('/work/getset11', ['getset11', 'sciflare']),
    csRoute,
  );
  assert.equal(
    parseAppRouteFromLocation('/work/unknown', ['getset11']),
    'work',
  );

  // Returning to Selected Work keeps 76px floating navbar offset; returning to #other-world aligns flush at 0px
  assert.equal(SELECTED_WORK_SCROLL_OFFSET_PX, 76);
  assert.equal(getSectionScrollOffsetPx('work'), 76);
  assert.equal(getSectionScrollOffsetPx('other-world'), 0);
  assert.equal(computeSectionScrollY(920), 844);
  assert.equal(computeSectionScrollY(3034, getSectionScrollOffsetPx('other-world')), 3034);
  assert.equal(computeSectionScrollY(40), 0);
  assert.equal(computeSectionScrollY(Number.NaN), 0);

  // Edge arrow hover detection
  assert.equal(computeEdgeHoverSide(40, 1440), 'left');
  assert.equal(computeEdgeHoverSide(1400, 1440), 'right');
  assert.equal(computeEdgeHoverSide(720, 1440), null);
  assert.equal(computeEdgeHoverSide(20, 390), null);
});

test('Footer Snake game handles movement, buffered turns, eating growth, speed ramp, and wall/self collisions', () => {
  const initial = createInitialSnakeState(4);
  assert.equal(initial.status, 'ready');
  assert.equal(initial.score, 0);
  assert.equal(initial.bestScore, 4);
  assert.equal(initial.snake.length, 3);
  assert.equal(initial.direction, 'right');
  assert.equal(isOppositeDirection('right', 'left'), true);
  assert.equal(isOppositeDirection('right', 'up'), false);

  // Start playing and verify 180-degree reversal is blocked while buffered corner turn works
  let state: SnakeGameState = { ...initial, status: 'playing' };
  state = queueSnakeDirection(state, 'left');
  assert.equal(state.directionQueue.length, 0);

  state = queueSnakeDirection(state, 'down');
  state = queueSnakeDirection(state, 'left');
  assert.deepEqual(state.directionQueue, ['down', 'left']);

  const afterTick1 = stepSnakeState(state);
  assert.equal(afterTick1.direction, 'down');
  assert.equal(afterTick1.snake[0].y, initial.snake[0].y + 1);
  assert.deepEqual(afterTick1.directionQueue, ['left']);

  const afterTick2 = stepSnakeState(afterTick1);
  assert.equal(afterTick2.direction, 'left');
  assert.equal(afterTick2.snake[0].x, afterTick1.snake[0].x - 1);

  // Eating food increments score, grows snake length, accelerates tickMs, and spawns new unoccupied food
  const eatSetup = {
    ...initial,
    status: 'playing' as const,
    food: { x: initial.snake[0].x + 1, y: initial.snake[0].y },
  };
  const afterEat = stepSnakeState(eatSetup, SNAKE_GAME_CONFIG, () => 0.25);
  assert.equal(afterEat.score, 1);
  assert.equal(afterEat.snake.length, initial.snake.length + 1);
  assert.equal(afterEat.justAte, true);
  assert.equal(afterEat.tickMs, computeSnakeTickMs(1));
  assert.ok(afterEat.tickMs < initial.tickMs);
  assert.equal(
    afterEat.snake.some((seg) => seg.x === afterEat.food.x && seg.y === afterEat.food.y),
    false,
  );

  // Hitting any outer wall wraps seamlessly to the opposite side without ending the run
  const rightWrapSetup: SnakeGameState = {
    ...initial,
    status: 'playing',
    score: 7,
    bestScore: 4,
    snake: [
      { x: SNAKE_GAME_CONFIG.cols - 1, y: 5 },
      { x: SNAKE_GAME_CONFIG.cols - 2, y: 5 },
      { x: SNAKE_GAME_CONFIG.cols - 3, y: 5 },
    ],
    direction: 'right',
  };
  const afterRightWrap = stepSnakeState(rightWrapSetup);
  assert.equal(afterRightWrap.status, 'playing');
  assert.equal(afterRightWrap.snake[0].x, 0);
  assert.equal(afterRightWrap.snake[0].y, 5);
  assert.equal(afterRightWrap.score, 7);

  const leftWrapSetup: SnakeGameState = {
    ...rightWrapSetup,
    snake: [
      { x: 0, y: 5 },
      { x: 1, y: 5 },
      { x: 2, y: 5 },
    ],
    direction: 'left',
  };
  const afterLeftWrap = stepSnakeState(leftWrapSetup);
  assert.equal(afterLeftWrap.status, 'playing');
  assert.equal(afterLeftWrap.snake[0].x, SNAKE_GAME_CONFIG.cols - 1);

  const topWrapSetup: SnakeGameState = {
    ...rightWrapSetup,
    snake: [
      { x: 5, y: 0 },
      { x: 5, y: 1 },
      { x: 5, y: 2 },
    ],
    direction: 'up',
  };
  const afterTopWrap = stepSnakeState(topWrapSetup);
  assert.equal(afterTopWrap.status, 'playing');
  assert.equal(afterTopWrap.snake[0].y, SNAKE_GAME_CONFIG.rows - 1);

  const bottomWrapSetup: SnakeGameState = {
    ...rightWrapSetup,
    snake: [
      { x: 5, y: SNAKE_GAME_CONFIG.rows - 1 },
      { x: 5, y: SNAKE_GAME_CONFIG.rows - 2 },
      { x: 5, y: SNAKE_GAME_CONFIG.rows - 3 },
    ],
    direction: 'down',
  };
  const afterBottomWrap = stepSnakeState(bottomWrapSetup);
  assert.equal(afterBottomWrap.status, 'playing');
  assert.equal(afterBottomWrap.snake[0].y, 0);

  // Self collision resets directly to initial ready state (no Game Over screen) while preserving bestScore
  const selfSetup: SnakeGameState = {
    ...initial,
    status: 'playing',
    score: 9,
    bestScore: 4,
    snake: [
      { x: 5, y: 5 },
      { x: 6, y: 5 },
      { x: 6, y: 6 },
      { x: 5, y: 6 },
      { x: 4, y: 6 },
      { x: 4, y: 5 },
    ],
    direction: 'down',
  };
  const afterSelf = stepSnakeState(selfSetup);
  assert.equal(afterSelf.status, 'ready');
  assert.equal(afterSelf.justReset, true);
  assert.equal(afterSelf.score, 0);
  assert.equal(afterSelf.bestScore, 9);
  assert.equal(afterSelf.snake.length, 3);
});

test('Pinned photo wall blurs & frosts smoothly for right-side About me overlay and precedes Experience section', () => {
  // Zoom runway clamps at 1 while photo wall remains pinned for the About me scroll-over
  assert.equal(computePhotoWallZoomProgress(100, 1575), 0);
  assert.ok(Math.abs(computePhotoWallZoomProgress(-787.5, 1575) - 0.5) < 1e-6);
  assert.equal(computePhotoWallZoomProgress(-1575, 1575), 1);
  assert.equal(computePhotoWallZoomProgress(-2800, 1575), 1);

  // Before About me enters from bottom edge -> zero frost (crisp moving photo wall)
  const beforeAbout = computePhotoWallFrostState(920, 1600, 900);
  assert.equal(beforeAbout.frostOpacity, 0);
  assert.equal(beforeAbout.active, false);

  // While About me enters from bottom -> frost ramps smoothly upward
  const enteringAbout = computePhotoWallFrostState(620, 1300, 900);
  assert.ok(enteringAbout.frostOpacity > 0.4 && enteringAbout.frostOpacity < 0.99);
  assert.equal(enteringAbout.active, true);

  // While About me is centered in view -> full blur + frost for crisp legibility
  const readingAbout = computePhotoWallFrostState(120, 780, 900);
  assert.equal(readingAbout.frostOpacity, 1);
  assert.equal(readingAbout.active, true);

  // Once About me has scrolled completely off the top -> frost clears cleanly so crisp photo wall scrolls up
  const afterAbout = computePhotoWallFrostState(-740, -80, 900);
  assert.equal(afterAbout.frostOpacity, 0);
  assert.equal(afterAbout.active, false);

  // Experience section data matches Karthikeyan's career & resume cleanly
  assert.equal(EXPERIENCE_ROLES.length, 4);
  assert.deepEqual(
    EXPERIENCE_ROLES.map((r) => r.company),
    ['Invictus11', 'GetSet11', 'Sciflare Technologies', 'Deductiveclouds Solutions'],
  );
  assert.equal(EDUCATION_ITEMS.length, 1);
  assert.equal(EDUCATION_ITEMS[0].degree, 'BSc in Computer Science');
  assert.ok(EXPERIENCE_SKILLS.length >= 6);
  assert.ok(EXPERIENCE_SKILLS.includes('Figma'));
  assert.deepEqual(
    DAILY_TOOL_STACK.map((t) => t.name),
    [
      'Figma',
      'Framer',
      'Cursor',
      'Google AI Studio',
      'Claude',
      'ChatGPT',
      'Adobe Photoshop',
      'Adobe Illustrator',
      'LottieFiles',
    ],
  );
  for (const tool of DAILY_TOOL_STACK) {
    assert.ok(tool.logoUrl.startsWith('https://'), `Expected https logo URL for ${tool.name}`);
  }
});

test('About me card peeks 30% after photo wall reveal, centers in Story, auto-switches to TL;DR, then scrolls up cleanly', () => {
  const vh = 900;
  const cardH = 560;

  // During desk window zoom: card remains hidden below bottom edge
  const duringZoom = computeAboutCardStageFrame(0.18, vh, cardH);
  assert.equal(duringZoom.cardPhase, 'hidden');
  assert.equal(duringZoom.cardOpacity, 0);
  assert.equal(duringZoom.recommendedMode, 'story');

  // Right after photo wall finishes revealing: card peeks exact 30% from bottom edge
  const atPeek = computeAboutCardStageFrame(0.41, vh, cardH);
  assert.equal(atPeek.zoomProgress, 1);
  assert.equal(atPeek.cardPhase, 'peek');
  assert.equal(atPeek.cardOpacity, 1);
  assert.equal(atPeek.recommendedMode, 'story');
  const peekCardTop = (vh - cardH) / 2 + atPeek.cardTranslateYPx;
  const visibleFraction = (vh - peekCardTop) / cardH;
  assert.ok(
    Math.abs(visibleFraction - 0.3) < 0.005,
    `Expected exact 30% peek visible fraction, got ${visibleFraction}`,
  );

  // Next scroll moves card to exact center (translateY = 0) in Story mode
  const atCenterStory = computeAboutCardStageFrame(0.6, vh, cardH);
  assert.equal(atCenterStory.cardPhase, 'story');
  assert.equal(atCenterStory.cardTranslateYPx, 0);
  assert.equal(atCenterStory.recommendedMode, 'story');

  // Next scroll switches automatically to TL;DR while card remains centered
  const atCenterTldr = computeAboutCardStageFrame(0.72, vh, cardH);
  assert.equal(atCenterTldr.cardPhase, 'tldr');
  assert.equal(atCenterTldr.cardTranslateYPx, 0);
  assert.equal(atCenterTldr.recommendedMode, 'tldr');

  // Further scroll moves card upward off-screen before photo wall unsticks into Experience
  const midExit = computeAboutCardStageFrame(0.9, vh, cardH);
  assert.equal(midExit.cardPhase, 'exiting');
  assert.ok(midExit.cardTranslateYPx < -200);

  const fullExit = computeAboutCardStageFrame(1, vh, cardH);
  assert.equal(fullExit.cardPhase, 'exiting');
  const exitCardBottom = (vh + cardH) / 2 + fullExit.cardTranslateYPx;
  assert.ok(exitCardBottom < 0, `Expected card completely above top edge at exit, got bottom=${exitCardBottom}`);
});

test('First scroll triggers automatic window zoom + simultaneous About me rise to center, next moves card up directly (no scroll TL;DR), then normal scroll', () => {
  // Forward discrete trigger steps (direct: resting -> story -> completed -> pass-through)
  const s1 = getNextTriggerStep('resting', 'down');
  assert.equal(s1.action, 'animate-intro-forward');
  assert.equal(s1.nextStep, 'story');
  assert.equal(s1.shouldIntercept, true);

  const s2 = getNextTriggerStep('story', 'down');
  assert.equal(s2.action, 'animate-exit-forward');
  assert.equal(s2.nextStep, 'completed');
  assert.equal(s2.shouldIntercept, true);

  const s3 = getNextTriggerStep('completed', 'down');
  assert.equal(s3.action, 'pass-through');
  assert.equal(s3.shouldIntercept, false);

  // Reverse discrete trigger steps
  assert.equal(getNextTriggerStep('completed', 'up').action, 'animate-exit-reverse');
  assert.equal(getNextTriggerStep('completed', 'up').nextStep, 'story');
  assert.equal(getNextTriggerStep('story', 'up').action, 'animate-intro-reverse');
  assert.equal(getNextTriggerStep('story', 'up').nextStep, 'resting');
  assert.equal(getNextTriggerStep('resting', 'up').shouldIntercept, false);

  // Stage remains strictly locked while About me is on screen or transitioning, and unlocks after exit
  assert.equal(isOtherWorldStageLocked('resting', false), false);
  assert.equal(isOtherWorldStageLocked('resting', true), true);
  assert.equal(isOtherWorldStageLocked('story', false), true);
  assert.equal(isOtherWorldStageLocked('story', true), true);
  assert.equal(isOtherWorldStageLocked('completed', false), false);
  assert.equal(isOtherWorldStageLocked('completed', true), true);

  // Photo wall hover is disabled during desk view and zoom/rise animation, and activates only after About me card is completely revealed
  assert.equal(isPhotoWallHoverEnabled('resting', 0, false), false);
  assert.equal(isPhotoWallHoverEnabled('resting', 0.65, true), false);
  assert.equal(isPhotoWallHoverEnabled('resting', 1, true), false);
  assert.equal(isPhotoWallHoverEnabled('story', 0.95, false), false);
  assert.equal(isPhotoWallHoverEnabled('story', 1, true), false);
  assert.equal(isPhotoWallHoverEnabled('story', 1, false), true);
  assert.equal(isPhotoWallHoverEnabled('completed', 1, true), false);
  assert.equal(isPhotoWallHoverEnabled('completed', 1, false), true);

  // Photo wall vertical grid coverage overshoots viewport by >20% so zero bottom gap can appear during portal scale
  const wallGrid = computePhotoWallGrid(1440, 900, 100, 12);
  assert.ok(
    wallGrid.rows * wallGrid.pitchPx > 900 * 1.25,
    `Expected full-bleed photo wall height > 1125px, got ${wallGrid.rows * wallGrid.pitchPx}`,
  );

  // Frame 0: resting desk sketch, About me hidden below
  const start = computeTriggeredOtherWorldFrame(0, 0, 1440, 900, 560);
  assert.equal(start.zoomFrame.deskOpacity, 1);
  assert.equal(start.zoomFrame.photoWallOpacity, 0);
  assert.equal(start.cardOpacity, 0);
  assert.equal(start.cardInteractive, false);

  // Mid automatic intro (introT = 0.65): photo wall is emerging AND About me is simultaneously rising in sync
  const midIntro = computeTriggeredOtherWorldFrame(0.65, 0, 1440, 900, 560);
  assert.equal(midIntro.zoomFrame.photoWallOpacity, 1);
  assert.ok(midIntro.cardOpacity > 0.5);
  assert.ok(midIntro.cardTranslateYPx > 0 && midIntro.cardTranslateYPx < 450);

  // End of automatic intro (introT = 1): full photo wall visible & About me locked dead-center
  const endIntro = computeTriggeredOtherWorldFrame(1, 0, 1440, 900, 560);
  assert.equal(endIntro.zoomFrame.deskOpacity, 0);
  assert.equal(endIntro.zoomFrame.photoWallOpacity, 1);
  assert.equal(endIntro.cardTranslateYPx, 0);
  assert.equal(endIntro.cardOpacity, 1);
  assert.equal(endIntro.cardInteractive, true);

  // Smooth upward exit (exitT = 1): About me card completely above top edge of viewport
  const endExit = computeTriggeredOtherWorldFrame(1, 1, 1440, 900, 560);
  assert.ok(endExit.cardTranslateYPx < -700);
  assert.equal(endExit.cardInteractive, false);
});

test('CV side drawer uses 720px default (50% of 1440px screen) and scales relatively on bigger screens', () => {
  assert.equal(CV_DRAWER_SIZING.baseViewportPx, 1440);
  assert.equal(CV_DRAWER_SIZING.defaultWidthPx, 720);

  // Exact 50% converted to px on the 1440px reference screen
  assert.equal(computeCvDrawerWidthPx(1440), 720);

  // Default 720px preserved on standard laptops (not locked to 50% on every screen)
  assert.equal(computeCvDrawerWidthPx(1280), 720);
  assert.equal(computeCvDrawerWidthPx(1024), 720);

  // Scales relatively (less than 50%) on larger monitors and caps gracefully on ultrawide
  const w1920 = computeCvDrawerWidthPx(1920);
  assert.equal(w1920, 840);
  assert.ok(w1920 > 720 && w1920 < 1920 * 0.5);

  const w2560 = computeCvDrawerWidthPx(2560);
  assert.equal(w2560, CV_DRAWER_SIZING.maxWidthPx);
  assert.ok(w2560 < 2560 * 0.5);

  // Clamps cleanly on tablet and goes full-width on narrow mobile
  assert.equal(computeCvDrawerWidthPx(768), Math.round(768 * 0.92));
  assert.equal(computeCvDrawerWidthPx(390), 390);
});

test('CV 3D printer simulates warming, stepped thermal feed, perforation tear, and printed floating state', () => {
  // Idle state ready to print
  const idle = evaluateCvPrinterFrame(-1);
  assert.equal(idle.phase, 'idle');
  assert.equal(idle.feedProgress, 0);
  assert.equal(idle.showGrabLink, false);
  assert.equal(canTriggerCvPrint('idle'), true);

  // Warming state immediately after click
  const warming = evaluateCvPrinterFrame(250);
  assert.equal(warming.phase, 'warming');
  assert.equal(warming.feedProgress, 0);
  assert.match(warming.statusMessage, /Warming up the printer/i);
  assert.equal(canTriggerCvPrint('warming'), false);

  // Stepped thermal line-feed advances monotonically from 0 -> 1
  assert.equal(computeThermalFeedProgress(0), 0);
  assert.equal(computeThermalFeedProgress(1), 1);
  const fEarly = computeThermalFeedProgress(0.2);
  const fMid = computeThermalFeedProgress(0.5);
  const fLate = computeThermalFeedProgress(0.85);
  assert.ok(fEarly > 0 && fMid > fEarly && fLate > fMid && fLate < 1);

  const printingMid = evaluateCvPrinterFrame(
    CV_PRINTER_TIMING.warmingDurationMs + CV_PRINTER_TIMING.printingDurationMs * 0.5,
  );
  assert.equal(printingMid.phase, 'printing');
  assert.ok(printingMid.feedProgress > 0.45 && printingMid.feedProgress < 0.65);
  assert.equal(canTriggerCvPrint('printing'), false);

  // Tearing phase detaches the fully emerged sheet cleanly
  const tearing = evaluateCvPrinterFrame(
    CV_PRINTER_TIMING.warmingDurationMs +
      CV_PRINTER_TIMING.printingDurationMs +
      CV_PRINTER_TIMING.tearingDurationMs * 0.5,
  );
  assert.equal(tearing.phase, 'tearing');
  assert.equal(tearing.feedProgress, 1);
  assert.ok(tearing.tearProgress > 0.4 && tearing.tearProgress < 0.6);
  assert.equal(canTriggerCvPrint('tearing'), false);

  // Final printed state displays download check status + Grab the PDF link & allows reprinting
  const printed = evaluateCvPrinterFrame(CV_PRINTER_TOTAL_DURATION_MS + 50);
  assert.equal(printed.phase, 'printed');
  assert.equal(printed.feedProgress, 1);
  assert.equal(printed.tearProgress, 1);
  assert.equal(printed.statusMessage, 'Printed. Check your downloads. Nothing there?');
  assert.equal(printed.showGrabLink, true);
  assert.equal(printed.slotLightIntensity, 0);
  assert.equal(canTriggerCvPrint('printed'), true);

  // Neon blue strip light stays off at rest/printed and glows brightly during warming & printing
  assert.equal(idle.slotLightIntensity, 0);
  assert.ok(warming.slotLightIntensity > 0.3 && warming.slotLightIntensity <= 0.9);
  assert.ok(printingMid.slotLightIntensity >= 0.75 && printingMid.slotLightIntensity <= 1);
  assert.ok(tearing.slotLightIntensity > 0 && tearing.slotLightIntensity < 0.85);

  // Delayed download triggers strictly when tearing begins (never during warming/printing)
  assert.equal(shouldTriggerCvDownload('idle', 'warming'), false);
  assert.equal(shouldTriggerCvDownload('warming', 'printing'), false);
  assert.equal(shouldTriggerCvDownload('printing', 'printing'), false);
  assert.equal(shouldTriggerCvDownload('printing', 'tearing'), true);
  assert.equal(shouldTriggerCvDownload('tearing', 'tearing'), false);
  assert.equal(shouldTriggerCvDownload('tearing', 'printed'), false);
  assert.equal(shouldTriggerCvDownload('warming', 'printed'), true);
});

test('CV printer sound schedule syncs 14 feed steps, warm-up, tear-off, mute gain, and original resume asset', () => {
  assert.equal(
    PORTFOLIO_COPY.resumePreviewImageUrl,
    '/assets/aistudio/karthikeyan_resume_sheet.png',
  );
  assert.equal(computeSoundMasterGain(false), CV_PRINTER_AUDIO_GAIN.unmuted);
  assert.equal(computeSoundMasterGain(true), 0);

  const schedule = buildPrinterSoundSchedule(false);
  assert.equal(schedule.totalDurationMs, CV_PRINTER_TOTAL_DURATION_MS);

  const warmupHum = schedule.cues.filter((c) => c.kind === 'warmup-hum');
  const feedSteps = schedule.cues.filter((c) => c.kind === 'feed-step');
  const tearCues = schedule.cues.filter((c) => c.kind === 'paper-tear');

  assert.equal(warmupHum.length, 1);
  assert.equal(feedSteps.length, CV_PRINTER_TIMING.feedLines);
  assert.equal(tearCues.length, 1);

  // Feed steps start right after warm-up and finish before paper tear begins
  assert.ok(feedSteps[0].startMs >= CV_PRINTER_TIMING.warmingDurationMs);
  assert.ok(
    tearCues[0].startMs >=
      CV_PRINTER_TIMING.warmingDurationMs + CV_PRINTER_TIMING.printingDurationMs,
  );

  // Reduced-motion audio schedule stays brief and crisp
  const reduced = buildPrinterSoundSchedule(true);
  assert.equal(reduced.totalDurationMs, CV_PRINTER_TIMING.reducedMotionTotalMs);
  assert.ok(reduced.cues.some((c) => c.kind === 'paper-tear'));
});

test('image manifest covers all active portfolio PNGs and 41 high-quality AVIF photo wall assets', () => {
  const activeUrls = [
    HERO_PORTRAIT_SRC,
    PORTFOLIO_COPY.resumePreviewImageUrl,
    ...SELECTED_WORK_PROJECTS.map((project) => project.thumbnailSrc),
  ];

  for (const url of activeUrls) {
    const entry = IMAGE_MANIFEST[url];
    assert.ok(entry, `Missing IMAGE_MANIFEST entry for ${url}`);
    assert.ok(entry.width > 0 && entry.height > 0);
    assert.ok(entry.lqip.startsWith('data:image/png;base64,'));
    assert.ok(entry.pngSrcSet?.includes('.png'));
    assert.ok(entry.defaultPngSrc?.endsWith('.png'));
    assert.equal(entry.fallbackSrc, url);
  }

  // Hero portrait selects the exact 640w responsive PNG variant at 2x DPR
  const heroEntry = IMAGE_MANIFEST[HERO_PORTRAIT_SRC];
  const hero640 = selectCandidateVariant(heroEntry.variants, 314, 2);
  assert.equal(hero640?.width, 640);
  assert.ok(hero640?.png?.endsWith('.png'));

  // Resolver returns crisp PNG variant and falls back gracefully for unknown paths
  assert.ok(
    resolveOptimalImageUrl(HERO_PORTRAIT_SRC, {
      format: 'png',
      targetWidthPx: 300,
      dpr: 1,
    }).endsWith('.png'),
  );
  assert.equal(
    resolveOptimalImageUrl('/assets/custom-unlisted.png', { format: 'png' }),
    '/assets/custom-unlisted.png',
  );

  // Save-Data and 2G network detection back off idle preloading
  assert.equal(isSaveDataEnabled({ saveData: true }), true);
  assert.equal(isSaveDataEnabled({ effectiveType: '2g' }), true);
  assert.equal(isSaveDataEnabled({ effectiveType: '4g', saveData: false }), false);
  assert.equal(isSaveDataEnabled(undefined), false);

  // Decoded registry tracks pre-warmed assets synchronously
  markAssetDecoded(HERO_PORTRAIT_SRC, hero640?.png);
  assert.equal(isAssetDecoded(HERO_PORTRAIT_SRC), true);

  // Photo Wall contains all 41 high-quality AVIF assets and matching personal notes
  assert.equal(PHOTO_WALL_IMAGES.length, 41);
  assert.equal(PHOTO_WALL_NOTES.length, 41);
  for (let i = 0; i < PHOTO_WALL_IMAGES.length; i += 1) {
    const photoKey = PHOTO_WALL_IMAGES[i];
    assert.ok(photoKey.startsWith('/assets/optimized/photo-wall/'));
    assert.ok(photoKey.endsWith('.avif'), `Expected AVIF photo wall tile, got ${photoKey}`);
    const entry = IMAGE_MANIFEST[photoKey];
    assert.ok(entry, `Missing IMAGE_MANIFEST entry for photo wall tile ${photoKey}`);
    assert.ok(entry.defaultAvifSrc?.endsWith('.avif'));
    assert.ok(entry.defaultSrc.endsWith('.avif'));
    assert.ok(entry.width >= 300);
    assert.ok(entry.lqip.startsWith('data:image/png;base64,'));
    assert.ok(resolveOptimalImageUrl(photoKey).endsWith('.avif'));
    const note = getPhotoWallNote(i);
    assert.ok(note.length >= 6 && note.length <= 50, `Expected concise note for #${i + 1}, got "${note}"`);
  }

  // First 41 slots cover all 41 unique photos without omission, repeat cleanly for excess frames,
  // and mirror identically across the -50% marquee seam
  const colsPerLoop = 16;
  const first41 = new Set<number>();
  for (let slot = 0; slot < 41; slot += 1) {
    const row = Math.floor(slot / colsPerLoop);
    const col = slot % colsPerLoop;
    first41.add(getPhotoWallTilePhotoIndex(row, col, colsPerLoop, 41));
  }
  assert.equal(first41.size, 41);
  assert.equal(
    getPhotoWallTilePhotoIndex(2, 5, colsPerLoop, 41),
    getPhotoWallTilePhotoIndex(2, 5 + colsPerLoop, colsPerLoop, 41),
  );
  const excessIndex = getPhotoWallTilePhotoIndex(8, 3, colsPerLoop, 41);
  assert.ok(excessIndex >= 0 && excessIndex < 41);
});

test('Photo Wall runs slower with non-alternating directions, interspersed empty shells, anti-clustered photos, and 400ms 3x hover config', () => {
  // Slower marquee durations (>= 75s per loop) and exact 400ms reveal + 3x zoom config
  assert.ok(
    PHOTO_WALL_CONFIG.rowDurationsSec.every((sec) => sec >= 75),
    'All photo wall row durations should run slowly (>= 75s per loop)',
  );
  assert.equal(PHOTO_WALL_CONFIG.hoverRevealDurationMs, 400);
  assert.equal(PHOTO_WALL_CONFIG.hoverZoomScale, 3);

  // Row directions are organic (not strictly alternating left/right every single row)
  let hasConsecutiveSameDirection = false;
  for (let i = 1; i < PHOTO_WALL_CONFIG.rowDirections.length; i += 1) {
    if (
      PHOTO_WALL_CONFIG.rowDirections[i] ===
      PHOTO_WALL_CONFIG.rowDirections[i - 1]
    ) {
      hasConsecutiveSameDirection = true;
      break;
    }
  }
  assert.equal(
    hasConsecutiveSameDirection,
    true,
    'Row directions should break predictable alternating left/right striping',
  );
  assert.ok(PHOTO_WALL_CONFIG.rowDirections.includes('left'));
  assert.ok(PHOTO_WALL_CONFIG.rowDirections.includes('right'));

  // Build desktop layout (11 rows x 16 cols = 176 slots for 40 photos)
  const rows = 11;
  const colsPerLoop = 16;
  const layout = buildPhotoWallLayout(rows, colsPerLoop, PHOTO_WALL_IMAGES.length);
  assert.equal(layout.length, rows);

  let emptyCount = 0;
  const seenPhotos = new Set<number>();

  for (let r = 0; r < rows; r += 1) {
    assert.equal(layout[r].length, colsPerLoop);
    for (let c = 0; c < colsPerLoop; c += 1) {
      const cell = layout[r][c];
      if (cell.kind === 'empty') {
        emptyCount += 1;
        // Empty shells never clump horizontally (even across wrap) or stack vertically
        const nextCell = layout[r][(c + 1) % colsPerLoop];
        assert.notEqual(nextCell.kind, 'empty');
        if (r + 1 < rows) {
          assert.notEqual(layout[r + 1][c].kind, 'empty');
        }
      } else {
        seenPhotos.add(cell.photoIndex);
        // Same photo never appears horizontally adjacent (including wrap) or directly stacked vertically
        const nextCell = layout[r][(c + 1) % colsPerLoop];
        if (nextCell.kind === 'photo') {
          assert.notEqual(nextCell.photoIndex, cell.photoIndex);
        }
        if (r + 1 < rows) {
          const belowCell = layout[r + 1][c];
          if (belowCell.kind === 'photo') {
            assert.notEqual(belowCell.photoIndex, cell.photoIndex);
          }
        }
      }
    }
  }

  // Interspersed empty shells present and all 41 unique photos represented
  assert.ok(
    emptyCount >= 20 && emptyCount <= Math.floor(rows * colsPerLoop * 0.3),
    `Expected balanced empty shell count, got ${emptyCount}`,
  );
  assert.equal(
    seenPhotos.size,
    PHOTO_WALL_IMAGES.length,
    'All 41 unique photos must be included in the layout',
  );

  // Zoomed Liquid Glass frame has subtle resting tilt and smooth cursor-follow physics
  const restMotion = createRestingPhotoZoomCursorState();
  assert.equal(restMotion.rotateZ, PHOTO_WALL_ZOOM_MOTION.restingTiltDeg);
  assert.ok(restMotion.rotateZ < 0 && restMotion.rotateZ > -5);

  const cornerTarget = computePhotoZoomCursorTarget(660, 340, 500, 500, 160, false);
  assert.equal(cornerTarget.frameX, PHOTO_WALL_ZOOM_MOTION.maxCursorTranslatePx);
  assert.equal(cornerTarget.frameY, -PHOTO_WALL_ZOOM_MOTION.maxCursorTranslatePx);
  assert.ok(cornerTarget.imageX < 0 && cornerTarget.imageY > 0);
  assert.ok(cornerTarget.pillX > 0 && cornerTarget.pillX < cornerTarget.frameX);

  const midMotion = lerpPhotoZoomCursorState(restMotion, cornerTarget, 16.667);
  assert.ok(midMotion.frameX > 0 && midMotion.frameX < cornerTarget.frameX);
  assert.equal(isPhotoZoomCursorSettled(midMotion, cornerTarget), false);
  assert.equal(isPhotoZoomCursorSettled(cornerTarget, cornerTarget), true);

  const reducedTarget = computePhotoZoomCursorTarget(660, 340, 500, 500, 160, true);
  assert.deepEqual(reducedTarget, restMotion);

  // Intentional cursor movement guard rejects stationary background marquee hits and accepts deliberate cursor placement
  assert.equal(isIntentionalPointerMove(null, null, 240, 320), true);
  assert.equal(isIntentionalPointerMove(240, 320, 240, 320), false);
  assert.equal(isIntentionalPointerMove(240, 320, 240.8, 320.5), false);
  assert.equal(isIntentionalPointerMove(240, 320, 243, 320), true);
  assert.equal(shouldAcceptIntentionalHover(0, 1000), false);
  assert.equal(shouldAcceptIntentionalHover(960, 1000), true);
  assert.equal(shouldAcceptIntentionalHover(700, 1000), false);

  // Water bubble sound parameters generate a single upward-swept droplet pop with subtle organic variation
  const bubble0 = buildWaterBubbleParams(0);
  const bubble1 = buildWaterBubbleParams(1);
  assert.ok(bubble0.startFreqHz >= 300 && bubble0.endFreqHz > bubble0.startFreqHz * 2);
  assert.ok(bubble0.durationMs >= 60 && bubble0.durationMs <= 120);
  assert.ok(bubble0.peakGain > 0 && bubble0.peakGain <= 0.35);
  assert.notEqual(bubble0.startFreqHz, bubble1.startFreqHz);
  assert.ok(WATER_BUBBLE_AUDIO_CONFIG.minTriggerIntervalMs >= 40);
});

test('CMS route, navbar Karke long-press gesture, scrypt hashing, Bearer sessions, and same-origin checks work securely', () => {
  // Dedicated /cms route parsing keeps top-level portfolio nav clean
  assert.equal(parseAppRouteFromLocation('/cms'), 'cms');
  assert.equal(parseAppRouteFromLocation('/CMS/'), 'cms');
  assert.equal(getRoutePath('cms'), CMS_ROUTE_PATH);
  assert.equal(isCmsRoute('cms'), true);
  assert.equal(isCmsRoute('work'), false);

  // Navbar long-press cancels on drift > 10px, clamps fill progress, and grows bottom linear blur to 5vh
  assert.equal(CMS_LONG_PRESS_DURATION_MS, 650);
  assert.equal(CMS_LONG_PRESS_MAX_BLUR_VH, 5);
  assert.equal(shouldCancelLongPress(100, 40, 104, 43), false);
  assert.equal(shouldCancelLongPress(100, 40, 118, 40), true);
  assert.equal(computeLongPressProgress(0), 0);
  assert.equal(computeLongPressProgress(CMS_LONG_PRESS_DURATION_MS / 2), 0.5);
  assert.equal(computeLongPressProgress(CMS_LONG_PRESS_DURATION_MS * 2), 1);
  assert.equal(computeLongPressBlurHeightVh(0), 0);
  assert.equal(computeLongPressBlurHeightVh(0.5), 2.5);
  assert.equal(computeLongPressBlurHeightVh(1), 5);
  assert.equal(computeLongPressBlurHeightVh(1.4), 5);

  // Salted scrypt hashing verifies matching password and rejects wrong password/salt
  const sampleSecret = 'TestFixturePass!2026';
  const { salt, hash } = hashPasswordScrypt(sampleSecret);
  assert.ok(salt.length === 32 && hash.length === 128);
  assert.equal(verifyPasswordScrypt(sampleSecret, salt, hash), true);
  assert.equal(verifyPasswordScrypt('WrongFixturePass!', salt, hash), false);
  assert.equal(timingSafeStringEqual('karke__', 'karke__'), true);
  assert.equal(timingSafeStringEqual('karke__', 'karke'), false);

  // Signed Bearer session tokens verify, reject tampering/expiry, and respect logout revocation
  const signingSecret = Buffer.from('0123456789abcdef0123456789abcdef', 'utf8');
  const revoked = new Set<string>();
  const { token, payload } = createSignedSessionToken('karke__', signingSecret, 1_700_000_000);
  assert.equal(
    verifySignedSessionToken(token, signingSecret, revoked, 1_700_000_100)?.sub,
    'karke__',
  );
  assert.equal(
    verifySignedSessionToken(`${token}tamper`, signingSecret, revoked, 1_700_000_100),
    null,
  );
  assert.equal(
    verifySignedSessionToken(token, signingSecret, revoked, payload.exp + 1),
    null,
  );
  revoked.add(payload.jti);
  assert.equal(
    verifySignedSessionToken(token, signingSecret, revoked, 1_700_000_100),
    null,
  );

  // Same-origin validation accepts matching hosts and rejects cross-origin spoofing
  assert.equal(
    isSameOriginRequest(
      'https://ais-dev-demo.asia-east1.run.app',
      'ais-dev-demo.asia-east1.run.app',
      'localhost:3000',
    ),
    true,
  );
  assert.equal(
    isSameOriginRequest('http://localhost:3000', undefined, 'localhost:3000'),
    true,
  );
  assert.equal(
    isSameOriginRequest(
      'https://evil.example.com',
      'ais-dev-demo.asia-east1.run.app',
      'localhost:3000',
    ),
    false,
  );
});

test('Hosting readiness: every referenced portfolio & manifest asset exists on disk and static configs are valid', () => {
  const publicDir = path.resolve(process.cwd(), 'public');
  const assertPublicFileExists = (urlPath: string) => {
    assert.ok(
      urlPath.startsWith('/'),
      `Asset URL must be root-relative (start with /): ${urlPath}`,
    );
    const fullPath = path.join(publicDir, urlPath.slice(1));
    assert.ok(
      fs.existsSync(fullPath),
      `Referenced asset is missing on disk: ${fullPath}`,
    );
    assert.ok(
      fs.statSync(fullPath).size > 0,
      `Referenced asset is empty (0 bytes): ${fullPath}`,
    );
  };

  // Core portfolio config assets
  assertPublicFileExists(HERO_PORTRAIT_SRC);
  assertPublicFileExists(PORTFOLIO_COPY.resumePdfUrl);
  assertPublicFileExists(PORTFOLIO_COPY.resumePreviewImageUrl);
  assert.equal(PORTFOLIO_COPY.githubUrl, 'https://github.com/kar-ke');

  for (const project of SELECTED_WORK_PROJECTS) {
    assertPublicFileExists(project.thumbnailSrc);
  }

  let totalPhotoWallThumbBytes = 0;
  for (const photoUrl of PHOTO_WALL_IMAGES) {
    assertPublicFileExists(photoUrl);
    const pwEntry = IMAGE_MANIFEST[photoUrl];
    assert.ok(pwEntry?.thumbSrc, `Missing WebP thumbSrc for ${photoUrl}`);
    assert.ok(pwEntry?.hoverSrc, `Missing AVIF hoverSrc for ${photoUrl}`);
    assertPublicFileExists(pwEntry.thumbSrc);
    assertPublicFileExists(pwEntry.hoverSrc);
    const thumbSize = fs.statSync(path.join(publicDir, pwEntry.thumbSrc.slice(1))).size;
    assert.ok(
      thumbSize <= PHOTO_WALL_THUMB_MAX_BYTES,
      `Photo Wall thumb exceeds 48 KB (${thumbSize} bytes): ${pwEntry.thumbSrc}`,
    );
    totalPhotoWallThumbBytes += thumbSize;
  }
  assert.ok(
    totalPhotoWallThumbBytes > 0 && totalPhotoWallThumbBytes < 1024 * 1024,
    `Expected total Photo Wall WebP thumbnails < 1 MB, got ${totalPhotoWallThumbBytes} bytes`,
  );

  // Every entry in the generated image manifest
  for (const [sourceUrl, entry] of Object.entries(IMAGE_MANIFEST)) {
    assertPublicFileExists(sourceUrl);
    assertPublicFileExists(entry.defaultSrc);
    assertPublicFileExists(entry.fallbackSrc);
    if (entry.thumbSrc) assertPublicFileExists(entry.thumbSrc);
    if (entry.hoverSrc) assertPublicFileExists(entry.hoverSrc);
    for (const variant of entry.variants) {
      if (variant.webp) assertPublicFileExists(variant.webp);
      if (variant.avif) assertPublicFileExists(variant.avif);
      if (variant.png) assertPublicFileExists(variant.png);
    }
  }

  // Favicon, service worker AVIF/HTML guards, and Vercel/Netlify hosting configs
  assertPublicFileExists('/favicon.svg');
  assertPublicFileExists('/_redirects');
  const swSource = fs.readFileSync(path.join(publicDir, 'sw-media.js'), 'utf8');
  assert.match(swSource, /avif/i, 'Service worker must cache AVIF optimized assets');
  assert.match(swSource, /text\/html/i, 'Service worker must refuse caching HTML responses');

  const vercelConfig = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8'),
  ) as { outputDirectory?: string; rewrites?: Array<{ destination?: string }> };
  assert.equal(vercelConfig.outputDirectory, 'dist');
  assert.ok(
    vercelConfig.rewrites?.some((rule) => rule.destination === '/index.html'),
    'vercel.json must include SPA fallback rewrite to /index.html',
  );
  assert.ok(
    fs.existsSync(path.resolve(process.cwd(), 'netlify.toml')),
    'netlify.toml must exist for Netlify deployments',
  );
});

test('CMS asset helpers enforce filename allow-list, path confinement, image decoding, and PHOTO_WALL_NOTES sync', () => {
  // Photo wall hover filename allow-list (strictly photo-XX.<hash>.avif; rejects non-AVIF & traversal)
  assert.equal(isValidPhotoWallFilename('photo-01.e82a1547.avif'), true);
  assert.equal(isValidPhotoWallFilename('photo-41.9a0bc12f.avif'), true);
  assert.equal(isValidPhotoWallFilename('photo-01.e82a1547.jpg'), false);
  assert.equal(isValidPhotoWallFilename('../secret.avif'), false);
  assert.equal(isValidPhotoWallFilename('sub/photo-01.e82a1547.avif'), false);
  assert.equal(isValidPhotoWallFilename('photo-01.e82a1547.svg'), false);
  assert.equal(isValidPhotoWallFilename('arbitrary.avif'), false);

  // Path confinement blocks traversal outside target folder
  const baseDir = path.resolve(process.cwd(), 'public/assets/optimized/photo-wall');
  const confined = resolveConfinedChild(baseDir, 'photo-01.e82a1547.avif');
  assert.equal(confined, path.join(baseDir, 'photo-01.e82a1547.avif'));
  assert.equal(resolveConfinedChild(baseDir, '../index.html'), null);
  assert.equal(resolveConfinedChild(baseDir, 'nested/photo-01.avif'), null);
  assert.equal(resolveConfinedChild(baseDir, ''), null);

  // Image data URL decoder accepts PNG/JPG/WebP/AVIF and rejects non-raster/script payloads
  const validPng = decodeImageDataUrl(
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  );
  assert.ok(validPng && validPng.length > 10);
  assert.equal(decodeImageDataUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='), null);
  assert.equal(decodeImageDataUrl('data:text/html;base64,PHNjcmlwdD4='), null);
  assert.equal(decodeImageDataUrl('not-a-data-url'), null);

  // PHOTO_WALL_NOTES parser matches live config and removes an index cleanly in memory
  const hobbiesPath = path.resolve(process.cwd(), 'src/config/hobbies.ts');
  const hobbiesSource = fs.readFileSync(hobbiesPath, 'utf8');
  const parsedNotes = parsePhotoWallNotesFromSource(hobbiesSource);
  assert.equal(parsedNotes.length, PHOTO_WALL_NOTES.length);
  assert.equal(parsedNotes[0], PHOTO_WALL_NOTES[0]);
  assert.equal(parsedNotes[parsedNotes.length - 1], PHOTO_WALL_NOTES[PHOTO_WALL_NOTES.length - 1]);

  const updatedSource = removePhotoWallNoteAtIndex(hobbiesSource, 1);
  const remainingNotes = parsePhotoWallNotesFromSource(updatedSource);
  assert.equal(remainingNotes.length, PHOTO_WALL_NOTES.length - 1);
  assert.equal(remainingNotes[0], PHOTO_WALL_NOTES[0]);
  assert.equal(remainingNotes[1], PHOTO_WALL_NOTES[2]);

  // PHOTO_WALL_ALT_TEXTS syncs on edit and delete in memory
  const parsedAlts = parsePhotoWallAltsFromSource(hobbiesSource);
  assert.equal(parsedAlts.length, PHOTO_WALL_NOTES.length);
  const editedHobbies = updatePhotoWallMetadataInSource(hobbiesSource, 0, {
    description: 'Updated rainbow hat caption',
    altText: 'Updated accessible alt text for photo 1',
  });
  assert.equal(parsePhotoWallNotesFromSource(editedHobbies)[0], 'Updated rainbow hat caption');
  assert.equal(parsePhotoWallAltsFromSource(editedHobbies)[0], 'Updated accessible alt text for photo 1');
  assert.equal(parsePhotoWallAltsFromSource(removePhotoWallAltAtIndex(hobbiesSource, 0)).length, parsedAlts.length - 1);

  // Hero Polaroid & Project metadata updates round-trip cleanly in memory
  const portfolioPath = path.resolve(process.cwd(), 'src/config/portfolio.ts');
  const portfolioSource = fs.readFileSync(portfolioPath, 'utf8');
  const editedHero = updateHeroMetadataInSource(portfolioSource, {
    description: 'Updated Hero Portrait',
    altText: 'Updated portrait alt text',
    polaroidCaption: 'me_02.jpg',
    locationLabel: 'Chennai, India',
  });
  const heroRead = readHeroMetadataFromPortfolioSource(editedHero);
  assert.equal(heroRead.description, 'Updated Hero Portrait');
  assert.equal(heroRead.altText, 'Updated portrait alt text');
  assert.equal(heroRead.polaroidCaption, 'me_02.jpg');
  assert.equal(heroRead.locationLabel, 'Chennai, India');

  const editedProject = updateProjectMetadataInSource(portfolioSource, 'getset11', {
    description: 'Updated GetSet11 Title',
    altText: 'Updated GetSet11 Alt',
    highlightBadge: '100+ Screens',
    role: 'Lead Product Designer',
    timeline: '2025 – 2026',
  });
  const projRead = readProjectMetadataFromPortfolioSource(editedProject, 'getset11');
  assert.equal(projRead?.description, 'Updated GetSet11 Title');
  assert.equal(projRead?.altText, 'Updated GetSet11 Alt');
  assert.equal(projRead?.highlightBadge, '100+ Screens');
  assert.equal(projRead?.role, 'Lead Product Designer');
  assert.equal(projRead?.timeline, '2025 – 2026');
});

test('CMS website analytics classifies sources, geography, devices, and aggregates KPIs + timeseries cleanly', () => {
  // Path sanitization excludes /cms & /api while preserving public portfolio routes
  assert.equal(sanitizePagePath('/'), '/');
  assert.equal(sanitizePagePath('/work/getset11/'), '/work/getset11');
  assert.equal(sanitizePagePath('/cms'), null);
  assert.equal(sanitizePagePath('/api/cms/auth/login'), null);

  // Source classification maps major referrers and UTM overrides
  assert.equal(classifyReferrerSource('', null, 'karke.design'), 'Direct');
  assert.equal(classifyReferrerSource('https://www.linkedin.com/in/karke', null, 'karke.design'), 'LinkedIn');
  assert.equal(classifyReferrerSource('https://www.behance.net/gallery/123', null, 'karke.design'), 'Behance');
  assert.equal(classifyReferrerSource('https://github.com/kar-ke', null, 'karke.design'), 'GitHub');
  assert.equal(classifyReferrerSource('', 'whatsapp', 'karke.design'), 'WhatsApp');

  // Geography prefers CDN geo headers and falls back cleanly to timezone
  assert.deepEqual(
    resolveCountryFromHeadersOrTimezone({ 'x-vercel-ip-country': 'IN' }, 'America/New_York'),
    { countryCode: 'IN', country: 'India' },
  );
  assert.deepEqual(
    resolveCountryFromHeadersOrTimezone({}, 'America/Los_Angeles'),
    { countryCode: 'US', country: 'United States' },
  );

  // Device detection
  assert.equal(detectDeviceCategory('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile', 390), 'Mobile');
  assert.equal(detectDeviceCategory('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)', 820), 'Tablet');
  assert.equal(detectDeviceCategory('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 1440), 'Desktop');

  // Aggregation computes live visitors, unique visitors, page views, bounce rate, avg session time, chart & breakdowns
  const nowMs = Date.parse('2026-12-01T15:30:00.000Z');
  const events: StoredAnalyticsEvent[] = [
    // Session 1 (active live visitor, 2 pages, 90s -> non-bounce)
    {
      id: 'e1',
      type: 'pageview',
      ts: nowMs - 120_000,
      visitorId: 'v_alpha1',
      sessionId: 's_alpha1',
      path: '/',
      source: 'LinkedIn',
      country: 'India',
      countryCode: 'IN',
      device: 'Desktop',
      durationSec: 0,
    },
    {
      id: 'e2',
      type: 'pageview',
      ts: nowMs - 30_000,
      visitorId: 'v_alpha1',
      sessionId: 's_alpha1',
      path: '/work/getset11',
      source: 'LinkedIn',
      country: 'India',
      countryCode: 'IN',
      device: 'Desktop',
      durationSec: 90,
    },
    // Session 2 (yesterday, 1 page, 0s -> bounce)
    {
      id: 'e3',
      type: 'pageview',
      ts: Date.parse('2026-11-30T10:00:00.000Z'),
      visitorId: 'v_beta22',
      sessionId: 's_beta22',
      path: '/',
      source: 'Direct',
      country: 'United States',
      countryCode: 'US',
      device: 'Mobile',
      durationSec: 0,
    },
  ];

  const report = aggregateAnalyticsReport(events, '2026-11-30', '2026-12-01', nowMs);
  assert.equal(report.granularity, 'day');
  assert.equal(report.liveVisitors, 1);
  assert.equal(report.uniqueVisitors, 2);
  assert.equal(report.totalPageViews, 3);
  assert.equal(report.bounceRate, 50);
  assert.equal(report.avgSessionDurationSec, 45);
  assert.equal(report.timeseries.length, 2);
  assert.equal(report.timeseries[0].pageViews, 1);
  assert.equal(report.timeseries[1].pageViews, 2);
  assert.equal(report.sources.length, 2);
  assert.equal(report.pages[0].label, '/');
  assert.equal(report.pages[0].count, 2);
  assert.equal(report.geography.length, 2);
  assert.equal(report.devices.length, 2);

  // Single-day filter switches cleanly to 24 hourly buckets
  const todayReport = aggregateAnalyticsReport(events, '2026-12-01', '2026-12-01', nowMs);
  assert.equal(todayReport.granularity, 'hour');
  assert.equal(todayReport.timeseries.length, 24);
  assert.equal(todayReport.totalPageViews, 2);
  assert.equal(todayReport.uniqueVisitors, 1);
});

test('Footer Tetris game starts from resting T-tetromino and handles movement, wall-kick rotation, ghost drop, line clearing, and top-out reset', () => {
  let seed = 17;
  const seededRng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Resting state matches reference silhouette: upright T-tetromino flush on the bottom floor (~25% from left)
  const initial = createInitialTetrisState(120, TETRIS_GAME_CONFIG, seededRng);
  assert.equal(initial.status, 'ready');
  assert.equal(initial.score, 0);
  assert.equal(initial.lines, 0);
  assert.equal(initial.bestScore, 120);
  assert.equal(initial.activePiece.type, 'T');
  assert.equal(initial.activePiece.rotation, 0);
  const restingCells = getActivePieceCells(initial.activePiece);
  assert.equal(restingCells.length, 4);
  assert.equal(Math.max(...restingCells.map((c) => c.y)), TETRIS_GAME_CONFIG.rows - 1);

  // Starting play anchors the resting T-tetromino onto the board and spawns the next piece at the top
  const started = startTetrisGame(initial, TETRIS_GAME_CONFIG, seededRng);
  assert.equal(started.status, 'playing');
  for (const cell of restingCells) {
    assert.equal(started.board[cell.y][cell.x], 'T');
  }
  assert.ok(started.activePiece.y <= 1);

  // Horizontal movement shifts piece and clamps cleanly at arena boundaries
  const movedLeft = moveTetrisPiece(started, -1, TETRIS_GAME_CONFIG);
  assert.equal(movedLeft.activePiece.x, started.activePiece.x - 1);
  let clampedLeft = movedLeft;
  for (let i = 0; i < TETRIS_GAME_CONFIG.cols + 4; i += 1) {
    clampedLeft = moveTetrisPiece(clampedLeft, -1, TETRIS_GAME_CONFIG);
  }
  const minLeftX = Math.min(...getActivePieceCells(clampedLeft.activePiece).map((c) => c.x));
  assert.equal(minLeftX, 0);

  // Wall-kick rotation keeps an I-piece inside bounds when rotated against the left wall
  const wallKickSetup: TetrisGameState = {
    ...started,
    board: createEmptyTetrisBoard(TETRIS_GAME_CONFIG),
    activePiece: { type: 'I', rotation: 1, x: -2, y: 2 },
  };
  const rotated = rotateTetrisPiece(wallKickSetup, TETRIS_GAME_CONFIG);
  assert.equal(rotated.activePiece.rotation, 2);
  assert.ok(getActivePieceCells(rotated.activePiece).every((c) => c.x >= 0 && c.x < TETRIS_GAME_CONFIG.cols));

  // Ghost landing Y projects straight down to the floor and hard drop locks immediately with drop bonus
  const emptyBoard = createEmptyTetrisBoard(TETRIS_GAME_CONFIG);
  const dropSetup: TetrisGameState = {
    ...started,
    board: emptyBoard,
    activePiece: { type: 'O', rotation: 0, x: 10, y: 0 },
    score: 0,
    lines: 0,
  };
  const ghostY = computeGhostPieceY(dropSetup.board, dropSetup.activePiece, TETRIS_GAME_CONFIG);
  assert.equal(ghostY, TETRIS_GAME_CONFIG.rows - 2);

  const afterHardDrop = hardDropTetrisPiece(dropSetup, TETRIS_GAME_CONFIG, seededRng);
  assert.equal(afterHardDrop.justLocked, true);
  assert.equal(afterHardDrop.board[TETRIS_GAME_CONFIG.rows - 1][10], 'O');
  assert.equal(afterHardDrop.board[TETRIS_GAME_CONFIG.rows - 2][11], 'O');
  assert.ok(afterHardDrop.score > 10);

  // Completing a full 22-cell bottom row clears it, awards line bonus, increments lines, and speeds up tickMs
  const almostFullBoard = createEmptyTetrisBoard(TETRIS_GAME_CONFIG);
  for (let c = 0; c < TETRIS_GAME_CONFIG.cols; c += 1) {
    if (c < 18) {
      almostFullBoard[TETRIS_GAME_CONFIG.rows - 1][c] = 'J';
    }
  }
  const clearSetup: TetrisGameState = {
    ...started,
    board: almostFullBoard,
    activePiece: { type: 'I', rotation: 0, x: 18, y: TETRIS_GAME_CONFIG.rows - 2 },
    score: 50,
    lines: 0,
    bestScore: 120,
    tickMs: TETRIS_GAME_CONFIG.initialTickMs,
  };
  const afterClear = stepTetrisState(clearSetup, TETRIS_GAME_CONFIG, seededRng);
  assert.deepEqual(afterClear.lastClearedRows, [TETRIS_GAME_CONFIG.rows - 1]);
  assert.equal(afterClear.lines, 1);
  assert.equal(afterClear.score, 160);
  assert.equal(afterClear.bestScore, 160);
  assert.equal(afterClear.tickMs, computeTetrisTickMs(1, TETRIS_GAME_CONFIG));
  assert.ok(afterClear.tickMs < clearSetup.tickMs);
  assert.ok(afterClear.board[TETRIS_GAME_CONFIG.rows - 1].every((cell) => cell === null));

  // Top-out resets cleanly to resting silhouette without Game Over banner while preserving bestScore
  const cloggedBoard = createEmptyTetrisBoard(TETRIS_GAME_CONFIG);
  for (let r = 0; r < TETRIS_GAME_CONFIG.rows; r += 1) {
    for (let c = 0; c < TETRIS_GAME_CONFIG.cols - 1; c += 1) {
      cloggedBoard[r][c] = 'L';
    }
  }
  const topOutSetup: TetrisGameState = {
    ...started,
    board: cloggedBoard,
    activePiece: { type: 'O', rotation: 0, x: 10, y: 0 },
    nextPiece: 'T',
    score: 240,
    bestScore: 160,
  };
  const afterTopOut = stepTetrisState(topOutSetup, TETRIS_GAME_CONFIG, seededRng);
  assert.equal(afterTopOut.status, 'ready');
  assert.equal(afterTopOut.justReset, true);
  assert.equal(afterTopOut.score, 0);
  assert.equal(afterTopOut.bestScore, 250);
  assert.equal(afterTopOut.activePiece.type, 'T');
});

test('Photo Wall dual-copy processor creates <=48 KB WebP thumbs + HD AVIF hovers and backfills/cleans disk cleanly', async () => {
  // Filename derivation & validation round-trip cleanly and reject traversal
  assert.equal(isValidPhotoWallHoverFilename('photo-07.a1b2c3d4.avif'), true);
  assert.equal(isValidPhotoWallThumbFilename('photo-07.a1b2c3d4.thumb.webp'), true);
  assert.equal(
    derivePhotoWallThumbFilename('photo-07.a1b2c3d4.avif'),
    'photo-07.a1b2c3d4.thumb.webp',
  );
  assert.equal(
    derivePhotoWallHoverFilename('photo-07.a1b2c3d4.thumb.webp'),
    'photo-07.a1b2c3d4.avif',
  );
  assert.equal(derivePhotoWallThumbFilename('../photo-07.a1b2c3d4.avif'), null);
  assert.equal(derivePhotoWallHoverFilename('photo-07.a1b2c3d4.jpg'), null);

  // Synthesize a detailed 720x720 RGB test PNG in memory to verify dual encoding
  const width = 720;
  const height = 720;
  const rawPixels = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 3;
      rawPixels[idx] = (x * 7 + y * 3) & 255;
      rawPixels[idx + 1] = ((x ^ y) * 5) & 255;
      rawPixels[idx + 2] = (y * 11 + x * 2) & 255;
    }
  }
  const sourcePng = await sharp(rawPixels, { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer();

  const dual = await encodePhotoWallDualCopy(sourcePng, 'photo-01');
  assert.match(dual.hoverFilename, /^photo-01\.[0-9a-f]{8}\.avif$/);
  assert.match(dual.thumbFilename, /^photo-01\.[0-9a-f]{8}\.thumb\.webp$/);
  assert.equal(dual.thumbWidth, PHOTO_WALL_THUMB_PX);
  assert.equal(dual.thumbHeight, PHOTO_WALL_THUMB_PX);
  assert.equal(dual.hoverWidth, 600);
  assert.equal(dual.hoverHeight, 600);
  assert.ok(dual.thumbBuffer.length > 0);
  assert.ok(
    dual.thumbBuffer.length <= PHOTO_WALL_THUMB_MAX_BYTES,
    `Expected WebP thumbnail <= ${PHOTO_WALL_THUMB_MAX_BYTES} bytes, got ${dual.thumbBuffer.length}`,
  );
  assert.ok(dual.hoverBuffer.length > 0);

  const thumbMeta = await sharp(dual.thumbBuffer).metadata();
  const hoverMeta = await sharp(dual.hoverBuffer).metadata();
  assert.equal(thumbMeta.format, 'webp');
  assert.equal(thumbMeta.width, PHOTO_WALL_THUMB_PX);
  assert.equal(hoverMeta.format, 'heif');
  assert.equal(hoverMeta.width, 600);

  // Disk sync backfills missing .thumb.webp from existing .avif, migrates legacy .jpg, and removes orphans
  const tmpDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'karke-photo-wall-test-'));
  try {
    // Seed: 1) existing AVIF missing its thumb, 2) legacy JPG, 3) orphaned .thumb.webp
    await fsp.writeFile(path.join(tmpDir, dual.hoverFilename), dual.hoverBuffer);
    const legacyJpg = await sharp(sourcePng).jpeg({ quality: 88 }).toBuffer();
    await fsp.writeFile(path.join(tmpDir, 'photo-02.11223344.jpg'), legacyJpg);
    await fsp.writeFile(path.join(tmpDir, 'photo-99.deadbeef.thumb.webp'), dual.thumbBuffer);

    const report = await syncPhotoWallDualCopiesOnDisk(tmpDir);
    assert.equal(report.pairs.length, 2);
    assert.equal(report.generatedThumbs, 2); // 1 backfilled + 1 migrated
    assert.equal(report.generatedHovers, 1); // 1 migrated from legacy JPG
    assert.equal(report.removedOrphans, 1);
    assert.ok(report.totalThumbBytes > 0 && report.totalThumbBytes <= PHOTO_WALL_THUMB_MAX_BYTES * 2);
    assert.ok(report.totalHoverBytes > 0);

    const remainingFiles = (await fsp.readdir(tmpDir)).sort();
    assert.equal(remainingFiles.length, 4);
    assert.equal(remainingFiles.filter((f) => f.endsWith('.thumb.webp')).length, 2);
    assert.equal(remainingFiles.filter((f) => f.endsWith('.avif')).length, 2);
    assert.equal(remainingFiles.some((f) => f.endsWith('.jpg')), false);
    assert.equal(remainingFiles.includes('photo-99.deadbeef.thumb.webp'), false);

    // Second sync is idempotent (0 new generations, 0 orphans removed)
    const secondReport = await syncPhotoWallDualCopiesOnDisk(tmpDir);
    assert.equal(secondReport.generatedThumbs, 0);
    assert.equal(secondReport.generatedHovers, 0);
    assert.equal(secondReport.removedOrphans, 0);
    assert.equal(secondReport.pairs.length, 2);
  } finally {
    await fsp.rm(tmpDir, { recursive: true, force: true });
  }

  // Image preloader resolves thumbSrc strictly for 100px tiles even on 3x DPR screens
  const sampleKey = Object.keys(IMAGE_MANIFEST).find((k) => k.includes('/photo-wall/'));
  if (sampleKey) {
    const sampleEntry = IMAGE_MANIFEST[sampleKey];
    const resolvedFor3xTile = resolveOptimalImageUrl(sampleKey, {
      targetWidthPx: 100,
      dpr: 3,
      format: 'thumb',
    });
    if (sampleEntry.thumbSrc) {
      assert.equal(resolvedFor3xTile, sampleEntry.thumbSrc);
    } else {
      assert.equal(resolvedFor3xTile, sampleEntry.defaultSrc);
    }
  }
});





