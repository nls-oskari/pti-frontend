import { CoordinateTransformationInstance } from './instance';

// register create function for bundleid
Oskari.bundle('coordinatetransformation', () => new CoordinateTransformationInstance());
