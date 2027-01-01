import type { FormControl, FormGroup } from '@angular/forms';
import type { Fuel } from '../../core/api/api';

/** What the form of a car keeps. A make or model that is chosen has its key beside its name. */
export type CarFields = FormGroup<{
  name: FormControl<string>;
  plate: FormControl<string>;
  make: FormControl<string>;
  makeKey: FormControl<string>;
  model: FormControl<string>;
  modelKey: FormControl<string>;
  year: FormControl<string>;
  fuel: FormControl<Fuel | null>;
}>;
