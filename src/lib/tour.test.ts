import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePopoverPosition,
  INITIAL_TOUR_STATE,
  TOUR_STEPS,
  tourReducer,
} from './tour';

test('TOUR_STEPS defines 6 unique bilingual click-to-advance stages', () => {
  assert.equal(TOUR_STEPS.length, 6);
  const ids = new Set(TOUR_STEPS.map((s) => s.id));
  const actionIds = new Set(TOUR_STEPS.map((s) => s.actionId));
  assert.equal(ids.size, 6);
  assert.equal(actionIds.size, 6);
  for (const step of TOUR_STEPS) {
    assert.ok(step.titleAr.length > 3 && step.titleEn.length > 3);
    assert.ok(step.targetSelector.startsWith('[data-tour='));
  }
});

test('tourReducer advances only on matching user action and completes after step 6', () => {
  let state = tourReducer(INITIAL_TOUR_STATE, { type: 'START' });
  assert.equal(state.status, 'active');
  assert.equal(state.stepIndex, 0);

  // Unrelated action must not prematurely advance step 0
  state = tourReducer(state, { type: 'ACTION_PERFORMED', actionId: 'copy_mcp_config' });
  assert.equal(state.stepIndex, 0);

  // Matching action advances cleanly through all 6 stages
  for (let i = 0; i < TOUR_STEPS.length; i++) {
    state = tourReducer(state, {
      type: 'ACTION_PERFORMED',
      actionId: TOUR_STEPS[i].actionId,
    });
    if (i < TOUR_STEPS.length - 1) {
      assert.equal(state.status, 'active');
      assert.equal(state.stepIndex, i + 1);
    } else {
      assert.equal(state.status, 'completed');
    }
  }
});

test('tourReducer handles PREV, NEXT, and CLOSE cleanly', () => {
  let state = tourReducer(INITIAL_TOUR_STATE, { type: 'START' });
  state = tourReducer(state, { type: 'PREV' });
  assert.equal(state.stepIndex, 0);

  state = tourReducer(state, { type: 'NEXT' });
  assert.equal(state.stepIndex, 1);

  state = tourReducer(state, { type: 'PREV' });
  assert.equal(state.stepIndex, 0);

  state = tourReducer(state, { type: 'CLOSE' });
  assert.equal(state.status, 'idle');
});

test('computePopoverPosition keeps tour card clamped inside desktop and mobile viewports', () => {
  // Desktop target near top-right edge
  const desktopPos = computePopoverPosition(
    { top: 70, left: 1200, width: 200, height: 40, bottom: 110, right: 1400 },
    1440,
    900
  );
  assert.ok(desktopPos.left >= 14);
  assert.ok(desktopPos.left + desktopPos.width <= 1440 - 14);
  assert.equal(desktopPos.placement, 'bottom');

  // Mobile target near bottom of viewport -> flips above target cleanly
  const mobilePos = computePopoverPosition(
    { top: 740, left: 20, width: 350, height: 44, bottom: 784, right: 370 },
    390,
    844
  );
  assert.equal(mobilePos.placement, 'top');
  assert.ok(mobilePos.top >= 14);
  assert.ok(mobilePos.left >= 14);
  assert.ok(mobilePos.left + mobilePos.width <= 390 - 14);
});
