import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { TextKey, UiTextPipe } from '../../../i18n/ui-text';
import {
  EXPERIENCE_TYPES,
  Experience,
  ExperienceService,
  experiencePeriod,
} from '../../../shared/services/experience.service';

export interface ExperienceGroup {
  type: number;
  labelKey: TextKey;
  items: Experience[];
}

@Component({
  selector: 'app-experience-section',
  imports: [TranslatePipe, UiTextPipe],
  templateUrl: './experience-section.component.html',
})
export class ExperienceSectionComponent implements OnInit {
  private readonly service = inject(ExperienceService);
  readonly loading = signal(true);
  readonly error = signal(false);
  readonly experiences = signal<Experience[]>([]);
  /** "Làm việc" trước, "Học tập" sau; trong mỗi mục giữ thứ tự server trả. Bỏ mục con rỗng. */
  readonly groups = computed<ExperienceGroup[]>(() =>
    EXPERIENCE_TYPES.map((t) => ({
      type: t.value,
      labelKey: t.labelKey,
      items: this.experiences().filter((e) => e.type === t.value),
    })).filter((g) => g.items.length),
  );
  readonly period = experiencePeriod;

  ngOnInit() {
    this.load();
  }

  async load() {
    this.loading.set(true);
    this.error.set(false);
    try {
      this.experiences.set(await this.service.getPublished());
    } catch {
      this.error.set(true);
    } finally {
      this.loading.set(false);
    }
  }
}
