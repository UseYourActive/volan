import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { PaperDetails } from '../../core/api/api';
import type { Draft } from '../../shared/draft';
import { InspectionForm } from './inspection-form';
import { InsuranceForm } from './insurance-form';
import type { Beginning } from './kind-form';
import { TaxForm } from './tax-form';
import { VignetteForm } from './vignette-form';

/** The form of the kind of this paper, new or known. What each part is for stands in `KindForm`. */
@Component({
  selector: 'app-paper-form',
  imports: [InspectionForm, InsuranceForm, TaxForm, VignetteForm],
  templateUrl: './paper-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaperForm {
  readonly carId = input.required<string>();
  readonly paper = input.required<Beginning>();
  readonly draft = input<Draft>();
  readonly button = input.required<string>();
  readonly working = input(false);
  readonly problem = input<unknown>();
  readonly send = output<PaperDetails>();
  readonly discarded = output();
}
