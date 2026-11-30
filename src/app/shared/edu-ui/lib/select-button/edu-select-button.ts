import { ChangeDetectionStrategy, Component, computed, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { EduPassThrough, EduPtRoot } from '../passthrough/edu-pt-root';

@Component({
	selector: 'edu-select-button',
	standalone: true,
	imports: [EduPtRoot],
	changeDetection: ChangeDetectionStrategy.OnPush,
	providers: [
		{
			provide: NG_VALUE_ACCESSOR,
			useExisting: forwardRef(() => EduSelectButton),
			multi: true,
		},
	],
	template: `
		<div
			class="edu-select-button"
			role="group"
			[eduPtRoot]="$safeNavigationMigration(pt()?.root)"
			[class.edu-select-button--disabled]="isFormDisabled()"
		>
			@for (opt of options(); track $index) {
				<button
					type="button"
					class="edu-select-button__option"
					[class.edu-select-button__option--selected]="isSelected(opt)"
					[attr.aria-pressed]="isSelected(opt)"
					[disabled]="isFormDisabled()"
					(click)="select(opt)"
				>
					<span class="edu-select-button__label">{{ getOptionLabel(opt) }}</span>
				</button>
			}
		</div>
	`,
	styleUrl: './edu-select-button.scss',
})
export class EduSelectButton implements ControlValueAccessor {
	readonly options = input<unknown[]>([]);
	readonly optionLabel = input<string>();
	readonly optionValue = input<string>();
	readonly allowEmpty = input(true);
	readonly disabled = input(false);
	readonly pt = input<EduPassThrough>();

	protected readonly value = signal<unknown>(null);
	private readonly cvaDisabled = signal(false);
	protected readonly isFormDisabled = computed(() => this.disabled() || this.cvaDisabled());

	private onChange: (value: unknown) => void = () => {};
	private onTouched: () => void = () => {};

	writeValue(value: unknown): void {
		this.value.set(value);
	}

	registerOnChange(fn: (value: unknown) => void): void {
		this.onChange = fn;
	}

	registerOnTouched(fn: () => void): void {
		this.onTouched = fn;
	}

	setDisabledState(isDisabled: boolean): void {
		this.cvaDisabled.set(isDisabled);
	}

	protected getOptionLabel(opt: unknown): unknown {
		const key = this.optionLabel();
		return key && typeof opt === 'object' && opt !== null
			? (opt as Record<string, unknown>)[key]
			: opt;
	}

	protected getOptionValue(opt: unknown): unknown {
		const key = this.optionValue();
		return key && typeof opt === 'object' && opt !== null
			? (opt as Record<string, unknown>)[key]
			: opt;
	}

	protected isSelected(opt: unknown): boolean {
		return this.getOptionValue(opt) === this.value();
	}

	protected select(opt: unknown): void {
		if (this.isFormDisabled()) {
			return;
		}
		if (this.isSelected(opt)) {
			if (this.allowEmpty()) {
				this.value.set(null);
				this.onChange(null);
			}
		} else {
			const optValue = this.getOptionValue(opt);
			this.value.set(optValue);
			this.onChange(optValue);
		}
		this.onTouched();
	}
}
