// Background-location explainer (board 08). Shown once before the first
// START, so the runner knows why Android is about to ask for location "all
// the time". CONTINUE hands over to the normal start (which opens the system
// prompt); NOT NOW cancels the start. It does not ask for anything itself.

import LocationNotice from './LocationNotice';

type BackgroundLocationExplainerProps = {
  visible: boolean;
  onContinue: () => void;
  onNotNow: () => void;
};

const POINTS = [
  'Records your route while your phone is locked',
  'Only during a run you start, stops when you finish',
  'Never shown live to anyone',
];

export default function BackgroundLocationExplainer({
  visible,
  onContinue,
  onNotNow,
}: BackgroundLocationExplainerProps) {
  return (
    <LocationNotice
      visible={visible}
      icon="phone-portrait-outline"
      title={'Track with the\nscreen off'}
      intro="Next, Android asks to allow location “all the time”. Here’s what that means:"
      points={POINTS}
      primaryLabel="CONTINUE"
      primaryIcon="arrow-forward"
      secondaryLabel="NOT NOW"
      onPrimary={onContinue}
      onSecondary={onNotNow}
    />
  );
}
