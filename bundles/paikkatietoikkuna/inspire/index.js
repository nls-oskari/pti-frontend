import { InspireInstance } from './instance';

// register create function for bundleid
Oskari.bundle('inspire', () => new InspireInstance());
