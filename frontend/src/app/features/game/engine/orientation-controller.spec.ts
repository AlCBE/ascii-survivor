import {
  OrientationController,
  ScreenOrientationAdapter,
  ScreenOrientationMode,
  mapPhysicalToLogicalPoint
} from './orientation-controller';

function createStubAdapter(
  initialSize: { width: number; height: number },
  nativeLockSucceeds: boolean
): ScreenOrientationAdapter & {
  size: { width: number; height: number };
  lockCalls: ScreenOrientationMode[];
  unlockCount: number;
} {
  const stub = {
    size: { ...initialSize },
    lockCalls: [] as ScreenOrientationMode[],
    unlockCount: 0,
    getPhysicalSize: () => stub.size,
    tryLockNative: async (target: ScreenOrientationMode) => {
      stub.lockCalls.push(target);
      return nativeLockSucceeds;
    },
    tryUnlockNative: () => {
      stub.unlockCount += 1;
    }
  };
  return stub;
}

describe('OrientationController', () => {
  it('enterPreferredLandscape_TelefonoVerticalSinSoporteNativo_ActivaHorizontalVirtual', async () => {
    // Arrange
    const adapter = createStubAdapter({ width: 390, height: 844 }, false);
    const ctrl = new OrientationController(adapter);

    // Act
    const metrics = await ctrl.enterPreferredLandscape();

    // Assert
    expect(adapter.lockCalls).toEqual(['landscape']);
    expect(metrics.virtualLandscape).toBe(true);
    expect(metrics.effectiveOrientation).toBe('landscape');
    expect(metrics.logicalWidth).toBe(844);
    expect(metrics.logicalHeight).toBe(390);
  });

  it('enterPreferredLandscape_TelefonoVerticalConLockNativo_NoUsaRotacionVirtual', async () => {
    // Arrange
    const adapter = createStubAdapter({ width: 390, height: 844 }, true);
    const ctrl = new OrientationController(adapter);

    // Act
    const metrics = await ctrl.enterPreferredLandscape();

    // Assert
    expect(adapter.lockCalls).toEqual(['landscape']);
    expect(metrics.virtualLandscape).toBe(false);
  });

  it('toggleOrientation_DesdeHorizontalVirtual_AlternaAVerticalYLuegoHorizontal', async () => {
    // Arrange
    const adapter = createStubAdapter({ width: 390, height: 844 }, false);
    const ctrl = new OrientationController(adapter);
    await ctrl.enterPreferredLandscape();

    // Act 1: pasar a vertical
    const portrait = await ctrl.toggleOrientation();

    // Assert 1
    expect(portrait.virtualLandscape).toBe(false);
    expect(portrait.effectiveOrientation).toBe('portrait');
    expect(portrait.logicalWidth).toBe(390);
    expect(portrait.logicalHeight).toBe(844);

    // Act 2: volver a horizontal
    const landscape = await ctrl.toggleOrientation();

    // Assert 2
    expect(landscape.virtualLandscape).toBe(true);
    expect(landscape.effectiveOrientation).toBe('landscape');
  });

  it('onPhysicalResize_UsuarioGiraElTelefonoFisicamente_DesactivaVirtualYSeAdapta', async () => {
    // Arrange
    const adapter = createStubAdapter({ width: 390, height: 844 }, false);
    const ctrl = new OrientationController(adapter);
    await ctrl.enterPreferredLandscape();

    // Act: el teléfono gira físicamente a horizontal (844x390)
    adapter.size = { width: 844, height: 390 };
    const afterRotate = ctrl.onPhysicalResize();

    // Assert
    expect(afterRotate.virtualLandscape).toBe(false);
    expect(afterRotate.effectiveOrientation).toBe('landscape');
    expect(afterRotate.logicalWidth).toBe(844);
    expect(afterRotate.logicalHeight).toBe(390);
    expect(adapter.unlockCount).toBeGreaterThan(0);

    // Act 2: gira físicamente de nuevo a vertical (390x844)
    adapter.size = { width: 390, height: 844 };
    const backPortrait = ctrl.onPhysicalResize();

    // Assert 2
    expect(backPortrait.virtualLandscape).toBe(false);
    expect(backPortrait.effectiveOrientation).toBe('portrait');
  });

  it('mapPhysicalToLogicalPoint_EnHorizontalVirtual_TransformaCoordenadasTouchConExactitud', () => {
    // Arrange
    const physW = 400;
    const physH = 800;

    // Act
    const normal = mapPhysicalToLogicalPoint(120, 250, physW, false);
    const topRightPhys = mapPhysicalToLogicalPoint(physW, 0, physW, true);
    const bottomLeftPhys = mapPhysicalToLogicalPoint(0, physH, physW, true);

    // Assert
    expect(normal).toEqual({ x: 120, y: 250 });
    expect(topRightPhys).toEqual({ x: 0, y: 0 });
    expect(bottomLeftPhys).toEqual({ x: physH, y: physW });
  });
});
