import type { Stage1Dictionary } from './stage1Types'

export type Locale = 'en' | 'uk'

export interface PluralForms {
  readonly one: string
  readonly few?: string
  readonly many?: string
  readonly other: string
}

export interface Dictionary extends Stage1Dictionary {
  readonly meta: {
    readonly title: string
    readonly canvasAria: string
  }
  readonly nav: {
    readonly moreTools: string
    readonly primaryModes: string
    readonly explore: string
    readonly sandbox: string
    readonly startTour: string
    readonly stopTour: string
    readonly startTourAria: string
    readonly stopTourAria: string
    readonly freeFlight: string
    readonly returnToOrbit: string
    readonly photoMode: string
    readonly fullscreen: string
    readonly settings: string
    readonly showSidebar: string
    readonly bodies: string
    readonly scenarios: string
    readonly controls: string
    readonly controlsTitle: string
  }
  readonly viewTools: {
    readonly aria: string
    readonly zoomIn: string
    readonly zoomOut: string
    readonly resetCamera: string
    readonly orbitPaths: string
    readonly predictedPaths: string
    readonly bodyLabels: string
  }
  readonly status: {
    readonly fps: string
    readonly openSettings: string
    readonly sandboxScale: string
    readonly trueScale: string
    readonly illustratedScale: string
  }
  readonly controls: {
    readonly aria: string
    readonly elapsedAria: string
    readonly calendarAria: string
    readonly calendarTitleApproximate: string
    readonly calendarTitleIllustrative: string
    readonly elapsedTime: string
    readonly reset: string
    readonly slower: string
    readonly faster: string
    readonly play: string
    readonly pause: string
    readonly speedAria: string
    readonly speedPresets: string
    readonly overview: string
    readonly overviewTitle: string
    readonly daysPerSec: string
  }
  readonly library: {
    readonly aria: string
    readonly solarSystem: string
    readonly scenarios: string
    readonly hideSidebar: string
    readonly searchPlaceholder: string
    readonly searchAria: string
    readonly clearSearch: string
    readonly focusOn: string
    readonly bodiesHeading: string
    readonly addBody: string
    readonly addBodyFull: string
    readonly satellitesSuffix: string
    readonly dwarfsAndComets: string
    readonly emptyLab: string
    readonly emptySearch: string
    readonly measurements: string
    readonly savedSystems: string
    readonly note: string
  }
  readonly details: {
    readonly collapse: string
    readonly expand: string
    readonly closeAndOverview: string
    readonly previousBody: string
    readonly nextBody: string
    readonly globe: string
    readonly shots: {
      readonly sunrise: string
      readonly night: string
      readonly pair: string
      readonly corona: string
      readonly ring: string
      readonly system: string
      readonly horizon: string
      readonly polar: string
    }
    readonly editBody: string
    readonly duplicate: string
    readonly removeBodyFirst: string
    readonly mass: string
    readonly diameter: string
    readonly meanSunDistance: string
    readonly meanParentDistance: string
    readonly orbitalPeriod: string
    readonly rotationPeriod: string
    readonly axialTilt: string
    readonly gravity: string
    readonly meanTemperature: string
    readonly knownMoons: string
    readonly radius: string
    readonly speed: string
    readonly uncertain: string
    readonly variable: string
    readonly years: string
    readonly days: string
    readonly hours: string
    readonly vectorsAria: string
    readonly axis: string
    readonly positionMm: string
    readonly velocityKms: string
    readonly sunNote: string
    readonly retrogradeNote: string
    readonly recenter: string
    readonly deleteBody: string
  }
  readonly settings: {
    readonly title: string
    readonly done: string
    readonly language: string
    readonly languageUk: string
    readonly languageEn: string
    readonly display: string
    readonly predictedPaths: string
    readonly orbitPaths: string
    readonly bodyLabels: string
    readonly motionTrails: string
    readonly accessibility: string
    readonly projector: string
    readonly reducedMotion: string
    readonly shortcuts: string
    readonly cinematicCamera: string
    readonly scale: string
    readonly illustrated: string
    readonly trueScale: string
    readonly trueScaleNote: string
    readonly illustratedNote: string
    readonly quality: string
    readonly qualityLabels: {
      readonly Low: string
      readonly Medium: string
      readonly High: string
      readonly Ultra: string
    }
    readonly qualityNotes: {
      readonly Low: string
      readonly Medium: string
      readonly High: string
      readonly Ultra: string
    }
    readonly adaptiveResolution: string
    readonly visualEffects: string
    readonly showFps: string
    readonly credits: string
    readonly notices: string
  }
  readonly shortcuts: {
    readonly title: string
    readonly close: string
    readonly items: readonly (readonly [string, string])[]
  }
  readonly calendar: {
    readonly title: string
    readonly date: string
    readonly timeUtc: string
    readonly steps: readonly [string, string, string, string, string]
    readonly planetaryPositions: string
    readonly illustrative: string
    readonly byDate: string
    readonly outOfRangeNote: string
    readonly datedNote: string
    readonly illustrativeNote: string
    readonly cancel: string
    readonly goToDate: string
  }
  readonly camera: {
    readonly previousView: string
    readonly nextView: string
    readonly flightAria: string
    readonly flightTitle: string
    readonly flightNote: string
    readonly flyForward: string
    readonly flyBackward: string
    readonly speed: string
    readonly exitFlight: string
    readonly photoAria: string
    readonly photoTitle: string
    readonly fov: string
    readonly exposure: string
    readonly resetLens: string
    readonly resumeTime: string
    readonly pauseTime: string
    readonly autoOrbit: string
    readonly hideControls: string
    readonly savePng: string
    readonly savePngTitle: string
    readonly exitPhoto: string
  }
  readonly lab: {
    readonly measurementsTitle: string
    readonly savedTitle: string
    readonly kinetic: string
    readonly potential: string
    readonly energy: string
    readonly step: string
    readonly energySuffix: string
    readonly energyDrift: string
    readonly driftTitle: string
    readonly undefined: string
    readonly chartAria: string
    readonly lastSeconds: string
    readonly start: string
    readonly paused: string
    readonly now: string
    readonly linearMomentum: string
    readonly angularMomentum: string
    readonly centerOfMass: string
    readonly sceneOverlays: string
    readonly overlayVelocity: string
    readonly overlayAcceleration: string
    readonly overlayCenter: string
    readonly overlayTrails: string
    readonly overlayOrbits: string
    readonly energyNote: string
    readonly filesNote: string
    readonly systemName: string
    readonly replaceSaved: string
    readonly saveLocally: string
    readonly exportJson: string
    readonly importJson: string
    readonly systemJsonAria: string
    readonly savedOnDevice: string
    readonly damaged: string
    readonly brokenLibrary: string
    readonly rawExport: string
    readonly resetLibrary: string
    readonly storageChanged: string
    readonly storageUnavailable: string
    readonly noSavedSystems: string
    readonly restorePrefix: string
    readonly confirmDelete: string
    readonly deletePrefix: string
    readonly savedToast: string
    readonly fileTooLarge: string
    readonly fileReadError: string
    readonly invalidJson: string
    readonly loadedToast: string
  }
  readonly editor: {
    readonly editTitle: string
    readonly duplicateTitle: string
    readonly createTitle: string
    readonly distanceTitle: string
    readonly speedTitle: string
    readonly name: string
    readonly color: string
    readonly bodyType: string
    readonly planetFallback: string
    readonly copySuffix: string
    readonly massLabel: string
    readonly massTitle: string
    readonly radiusLabel: string
    readonly radiusTitle: string
    readonly position: string
    readonly velocity: string
    readonly dragPositionNote: string
    readonly dragVelocityNote: string
    readonly outerOrbit: string
    readonly manual: string
    readonly launchEstimate: string
    readonly outerOrbitNote: string
    readonly orbitAround: string
    readonly circular: string
    readonly circularTitle: string
    readonly escape: string
    readonly escapeTitle: string
    readonly outerOrbitTitle: string
    readonly numericCoords: string
    readonly initialPosition: string
    readonly initialVelocity: string
    readonly axesNote: string
    readonly closeWarning: string
    readonly overlapWarning: string
    readonly cancel: string
    readonly saveChanges: string
    readonly duplicateAction: string
    readonly createAction: string
    readonly circularClearError: string
    readonly previewFallback: string
    readonly axisAria: string
    readonly updatedToast: string
    readonly addedToast: string
  }
  readonly placement: {
    readonly aria: string
    readonly gridTitle: string
    readonly zoomOut: string
    readonly zoomIn: string
    readonly zoomAria: string
    readonly zoomTitle: string
    readonly zoomValue: string
    readonly fitAll: string
  }
  readonly loading: {
    readonly webglError: string
    readonly reload: string
    readonly preparing: string
  }
  readonly toasts: {
    readonly pngReady: string
    readonly exportFailed: string
    readonly scenarioRestarted: string
    readonly simulationReset: string
    readonly fullscreenUnavailable: string
    readonly dateOutsideRange: string
  }
  readonly errors: {
    readonly sandboxFull: string
    readonly uniqueId: string
    readonly bodyNameLength: string
    readonly unknownBodyType: string
    readonly invalidColor: string
    readonly invalidField: string
    readonly valueRange: string
    readonly bodyMissing: string
    readonly invalidRecoil: string
    readonly recoilRange: string
    readonly invalidFile: string
    readonly systemNameLength: string
    readonly bodyCountRange: string
    readonly cannotReadSaved: string
    readonly needCentralBody: string
    readonly systemOutOfRange: string
    readonly placeBeyondInner: string
    readonly moveClearOfPrimary: string
    readonly unknownScenario: string
  }
  readonly plurals: {
    readonly body: PluralForms
  }
  readonly units: {
    readonly km: string
    readonly au: string
    readonly mm: string
    readonly kms: string
    readonly ms2: string
    readonly j: string
    readonly kg: string
    readonly kgms: string
    readonly kgm2s: string
    readonly earthMass: string
  }
  readonly bodyKinds: Record<string, string>
  readonly sandboxKinds: Record<string, string>
  readonly bodies: Record<string, { readonly name: string; readonly description: string }>
  readonly scenarios: Record<string, { readonly name: string; readonly description: string }>
  readonly tour: readonly string[]
}
