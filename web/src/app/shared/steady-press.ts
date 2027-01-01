import { Directive, ElementRef, inject } from '@angular/core';

/**
 * For the button that sends a form. A field that loses the focus explains what is wrong with it, and the page grows. On
 * the press that moved the button away below the finger, and the browser saw no click. So the press leaves the focus
 * where it is, and the click takes it, before the form is sent.
 */
@Directive({
  selector: 'button[appSteadyPress]',
  host: { '(mousedown)': '$event.preventDefault()', '(click)': 'takeFocus($event)' },
})
export class SteadyPress {
  private readonly button = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;

  /** Enter in a field also clicks the button, without a press (`detail` is 0). Then the field keeps the focus. */
  protected takeFocus({ detail }: MouseEvent): void {
    if (detail) this.button.focus({ focusVisible: false }); // the ring is for the keyboard
  }
}
