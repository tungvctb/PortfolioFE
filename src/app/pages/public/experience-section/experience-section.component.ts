import { Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  EXPERIENCE_TYPES,
  Experience,
  ExperienceService,
  experiencePeriod,
} from '../../../shared/services/experience.service';

export interface ExperienceGroup {
  type: number;
  label: string;
  items: Experience[];
}

@Component({
  selector: 'app-experience-section',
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
      label: t.label,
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
