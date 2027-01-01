import { Component, ElementRef, EventEmitter, Injector, Input, OnInit, Output, ViewChild, computed, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { UiText, UiTextPipe } from '../../../i18n/ui-text';
import { CheckboxComponent } from '../../../shared/components/form/input/checkbox.component';
import { InputFieldComponent } from '../../../shared/components/form/input/input-field.component';
import { TextAreaComponent } from '../../../shared/components/form/input/text-area.component';
import { LabelComponent } from '../../../shared/components/form/label/label.component';
import { AlertComponent } from '../../../shared/components/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/components/ui/button/button.component';
import { ModalComponent } from '../../../shared/components/ui/modal/modal.component';
import {
  EXPERIENCE_TYPES,
  Experience,
  ExperienceInput,
  ExperienceService,
} from '../../../shared/services/experience.service';
import { apiErrorMessage, apiFieldErrors, isNotFound, joinFieldErrors } from '../../../shared/utils/api-error';
import { focusAfterRender, restoreSubmitFocus } from '../../../shared/utils/focus';

type Field = keyof ExperienceInput;
type FieldErrors = Partial<Record<Field, UiText>>;

/** Giá trị các ô nhập. Ngày giữ dạng "yyyy-MM-dd", ô trống là "". "Đang làm" chỉ có ở giao diện. */
interface FormState {
  type: number;
  title: string;
  organization: string;
  description: string;
  startDate: string;
  endDate: string;
  current: boolean;
  isPublished: boolean;
}

// Thứ tự = thứ tự Tab, và là ô được đưa con trỏ tới khi có lỗi
const FIELDS: Field[] = ['type', 'title', 'organization', 'startDate', 'endDate', 'description', 'isPublished'];

const MAX_TITLE = 150;
const MAX_ORGANIZATION = 150;
const MAX_DESCRIPTION = 5000;
const MIN_DATE = '1950-01-01';
const MAX_DATE = '2100-12-31';
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Ngày đúng dạng "yyyy-MM-dd" và trong khoảng server nhận. Cùng dạng nên so chuỗi là so ngày. */
const isDateInRange = (value: string, min: string) => DATE_PATTERN.test(value) && value >= min && value <= MAX_DATE;

/** Modal thêm hoặc sửa kinh nghiệm. Trang cha tạo mới component này mỗi lần mở. */
@Component({
  selector: 'app-experience-form',
  imports: [
    AlertComponent,
    ButtonComponent,
    CheckboxComponent,
    InputFieldComponent,
    LabelComponent,
    ModalComponent,
    TextAreaComponent,
    TranslatePipe,
    UiTextPipe,
  ],
  templateUrl: './experience-form.component.html',
})
export class ExperienceFormComponent implements OnInit {
  private readonly experienceService = inject(ExperienceService);
  private readonly injector = inject(Injector);

  /** null = thêm mới. */
  @Input() experience: Experience | null = null;

  @Output() saved = new EventEmitter<Experience>();
  @Output() notFound = new EventEmitter<Experience>();
  @Output() closed = new EventEmitter<void>();

  @ViewChild('formEl') private formEl?: ElementRef<HTMLFormElement>;

  readonly types = EXPERIENCE_TYPES;
  readonly minDate = MIN_DATE;
  readonly maxDate = MAX_DATE;

  /** Mục chốt lúc mở form. Lưu theo biến này, không đọc lại input. */
  target: Experience | null = null;

  readonly form = signal<FormState>({
    type: 1,
    title: '',
    organization: '',
    description: '',
    startDate: '',
    endDate: '',
    current: false,
    isPublished: true,
  });
  readonly errors = signal<FieldErrors>({});
  readonly formError = signal<UiText | null>(null);
  readonly saving = signal(false);

  /** Giá trị các ô lúc mở form, để biết form đã bị sửa chưa. */
  private readonly initialForm = signal('');

  /** Có thay đổi chưa lưu: đóng modal thì hỏi lại. */
  readonly dirty = computed(() => !this.saving() && JSON.stringify(this.form()) !== this.initialForm());

  ngOnInit() {
    this.target = this.experience;
    const t = this.target;
    if (t) {
      this.form.set({
        type: t.type,
        title: t.title,
        organization: t.organization,
        description: t.description ?? '',
        startDate: t.startDate,
        endDate: t.endDate ?? '',
        current: t.endDate === null,
        isPublished: t.isPublished,
      });
    }
    this.initialForm.set(JSON.stringify(this.form()));
    this.focus('type');
  }

  /** Gán giá trị đúng kiểu của từng ô, không đổi hết thành chuỗi. */
  setField<K extends keyof FormState>(field: K, value: FormState[K]) {
    this.form.update((form) => ({ ...form, [field]: value }));
    if (field !== 'current') this.errors.update((errors) => ({ ...errors, [field]: undefined }));
  }

  setCurrent(checked: boolean) {
    // Giữ ngày kết thúc đã nhập, bỏ chọn thì hiện lại; lúc gửi vẫn là null
    this.setField('current', checked);
    this.errors.update((errors) => ({ ...errors, endDate: undefined }));
  }

  close() {
    if (!this.saving()) this.closed.emit();
  }

  async submit() {
    if (this.saving()) return;

    const form = this.form();
    const input: ExperienceInput = {
      type: form.type,
      title: form.title.trim(),
      organization: form.organization.trim(),
      description: form.description.trim(),
      startDate: form.startDate,
      // Đang làm thì gửi null, không bao giờ gửi chuỗi rỗng
      endDate: form.current || form.endDate === '' ? null : form.endDate,
      isPublished: form.isPublished,
    };

    this.formError.set(null);
    if (this.showErrors(this.validate(input, form))) return;

    const target = this.target;
    this.saving.set(true);
    try {
      const saved = target
        ? await this.experienceService.update(target.id, input)
        : await this.experienceService.create(input);
      this.saving.set(false);
      this.saved.emit(saved);
    } catch (err) {
      this.saving.set(false);
      if (target && isNotFound(err)) {
        this.notFound.emit(target);
        return;
      }
      this.showServerError(err);
    }
  }

  private validate(input: ExperienceInput, form: FormState): FieldErrors {
    const errors: FieldErrors = {};
    if (!this.types.some((t) => t.value === input.type)) errors.type = { key: 'experiences.errors.typeRequired' };

    if (!input.title) errors.title = { key: 'experiences.errors.titleRequired' };
    else if (input.title.length > MAX_TITLE)
      errors.title = { key: 'experiences.errors.titleTooLong', params: { max: MAX_TITLE } };

    if (!input.organization) errors.organization = { key: 'experiences.errors.organizationRequired' };
    else if (input.organization.length > MAX_ORGANIZATION)
      errors.organization = { key: 'experiences.errors.organizationTooLong', params: { max: MAX_ORGANIZATION } };

    if (input.description.length > MAX_DESCRIPTION)
      errors.description = { key: 'experiences.errors.descriptionTooLong', params: { max: MAX_DESCRIPTION } };

    const startOk = isDateInRange(input.startDate, MIN_DATE);
    if (!input.startDate) errors.startDate = { key: 'experiences.errors.startDateRequired' };
    else if (!startOk) errors.startDate = { key: 'experiences.errors.startDateInvalid' };

    if (!form.current) {
      if (input.endDate === null) errors.endDate = { key: 'experiences.errors.endDateRequired' };
      else if (!isDateInRange(input.endDate, '0000-01-01')) errors.endDate = { key: 'experiences.errors.endDateInvalid' };
      else if (startOk && input.endDate < input.startDate)
        errors.endDate = { key: 'experiences.errors.endDateBeforeStart' };
    }
    return errors;
  }

  private showServerError(err: unknown) {
    const errors: FieldErrors = {};
    const others: UiText[] = [];
    for (const { field, error } of apiFieldErrors(err)) {
      // Server trả field viết hoa chữ đầu (StartDate), so không phân biệt hoa thường
      const key = field.toLowerCase();
      const name = FIELDS.find((f) => f.toLowerCase() === key);
      // Lỗi ngày kết thúc khi đang bật "Đang làm" thì ô bị khóa, đưa lên lỗi chung
      if (name && !(name === 'endDate' && this.form().current)) errors[name] ??= error;
      else others.push(error);
    }

    const hasFieldError = this.showErrors(errors);
    this.formError.set(joinFieldErrors(others) ?? (hasFieldError ? null : apiErrorMessage(err)));
    if (!hasFieldError) restoreSubmitFocus(this.injector, () => this.formEl?.nativeElement);
  }

  /** Hiện lỗi dưới từng ô và đưa con trỏ tới ô sai đầu tiên. */
  private showErrors(errors: FieldErrors): boolean {
    this.errors.set(errors);
    const first = FIELDS.find((field) => errors[field]);
    if (first) this.focus(first);
    return first !== undefined;
  }

  // Chờ vẽ xong: lúc mới mở ô chưa có trong DOM, lúc đang lưu ô đang bị khóa
  private focus(field: Field) {
    focusAfterRender(this.injector, () => document.getElementById(`experience-${field}`));
  }
}
