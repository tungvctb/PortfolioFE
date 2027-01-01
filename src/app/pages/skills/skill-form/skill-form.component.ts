import { Component, ElementRef, EventEmitter, Injector, Input, OnInit, Output, ViewChild, computed, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { UiText, UiTextPipe } from '../../../i18n/ui-text';
import { CheckboxComponent } from '../../../shared/components/form/input/checkbox.component';
import { InputFieldComponent } from '../../../shared/components/form/input/input-field.component';
import { LabelComponent } from '../../../shared/components/form/label/label.component';
import { AlertComponent } from '../../../shared/components/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/components/ui/button/button.component';
import { ModalComponent } from '../../../shared/components/ui/modal/modal.component';
import { SKILL_LEVELS, Skill, SkillInput, SkillService } from '../../../shared/services/skill.service';
import { apiErrorMessage, apiFieldErrors, isNotFound, joinFieldErrors } from '../../../shared/utils/api-error';
import { focusAfterRender, restoreSubmitFocus } from '../../../shared/utils/focus';

type Field = keyof SkillInput;
type FieldErrors = Partial<Record<Field, UiText>>;

// Thứ tự = thứ tự Tab, và là ô được đưa con trỏ tới khi có lỗi
const FIELDS: Field[] = ['name', 'category', 'level', 'sortOrder', 'isPublished'];

const MAX_NAME = 100;
const MAX_CATEGORY = 100;
const MAX_SORT_ORDER = 9999;
const DEFAULT_LEVEL = 2;

/** Modal thêm hoặc sửa kỹ năng. Trang cha tạo mới component này mỗi lần mở. */
@Component({
  selector: 'app-skill-form',
  imports: [
    AlertComponent,
    ButtonComponent,
    CheckboxComponent,
    InputFieldComponent,
    LabelComponent,
    ModalComponent,
    TranslatePipe,
    UiTextPipe,
  ],
  templateUrl: './skill-form.component.html',
})
export class SkillFormComponent implements OnInit {
  private readonly skillService = inject(SkillService);
  private readonly injector = inject(Injector);

  /** null = thêm mới. */
  @Input() skill: Skill | null = null;
  /** Thứ tự điền sẵn khi thêm mới. */
  @Input() defaultSortOrder = 10;
  /** Các nhóm đang có, chỉ để gợi ý. */
  @Input() categories: string[] = [];

  @Output() saved = new EventEmitter<Skill>();
  @Output() notFound = new EventEmitter<Skill>();
  @Output() closed = new EventEmitter<void>();

  @ViewChild('formEl') private formEl?: ElementRef<HTMLFormElement>;

  readonly levels = SKILL_LEVELS;

  /** Kỹ năng chốt lúc mở form. Lưu theo biến này, không đọc lại input. */
  target: Skill | null = null;

  readonly form = signal<SkillInput>({
    name: '',
    category: '',
    level: DEFAULT_LEVEL,
    sortOrder: 10,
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
    this.target = this.skill;
    const t = this.target;
    this.form.set(
      t
        ? { name: t.name, category: t.category, level: t.level, sortOrder: t.sortOrder, isPublished: t.isPublished }
        : { name: '', category: '', level: DEFAULT_LEVEL, sortOrder: this.defaultSortOrder, isPublished: true }
    );
    this.initialForm.set(JSON.stringify(this.form()));
    this.focus('name');
  }

  /** Gán giá trị đúng kiểu của từng ô, không đổi hết thành chuỗi. */
  setField<K extends Field>(field: K, value: SkillInput[K]) {
    this.form.update((form) => ({ ...form, [field]: value }));
    this.errors.update((errors) => ({ ...errors, [field]: undefined }));
  }

  onSortOrderInput(value: string | number) {
    // Ô số trả số; ô trống trả 0. Giữ nguyên để validate chặn số lẻ
    this.setField('sortOrder', typeof value === 'number' ? value : Number(value));
  }

  close() {
    if (!this.saving()) this.closed.emit();
  }

  async submit() {
    if (this.saving()) return;

    const form = this.form();
    const input: SkillInput = {
      name: form.name.trim(),
      category: form.category.trim(),
      level: form.level,
      sortOrder: form.sortOrder,
      isPublished: form.isPublished,
    };

    this.formError.set(null);
    if (this.showErrors(this.validate(input))) return;

    const target = this.target;
    this.saving.set(true);
    try {
      const saved = target
        ? await this.skillService.update(target.id, input)
        : await this.skillService.create(input);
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

  private validate(input: SkillInput): FieldErrors {
    const errors: FieldErrors = {};
    if (!input.name) errors.name = { key: 'skills.errors.nameRequired' };
    else if (input.name.length > MAX_NAME) errors.name = { key: 'skills.errors.nameTooLong', params: { max: MAX_NAME } };

    if (input.category.length > MAX_CATEGORY)
      errors.category = { key: 'skills.errors.categoryTooLong', params: { max: MAX_CATEGORY } };

    if (!this.levels.some((l) => l.value === input.level)) errors.level = { key: 'skills.errors.levelRequired' };

    if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0 || input.sortOrder > MAX_SORT_ORDER)
      errors.sortOrder = { key: 'skills.errors.sortOrderInvalid', params: { max: MAX_SORT_ORDER } };
    return errors;
  }

  private showServerError(err: unknown) {
    const errors: FieldErrors = {};
    const others: UiText[] = [];
    for (const { field, error } of apiFieldErrors(err)) {
      // Server trả field viết hoa chữ đầu (Name), so không phân biệt hoa thường
      const key = field.toLowerCase();
      const name = FIELDS.find((f) => f.toLowerCase() === key);
      if (name) errors[name] ??= error;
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
    focusAfterRender(this.injector, () => document.getElementById(`skill-${field}`));
  }
}
