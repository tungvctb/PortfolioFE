import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { LanguageService } from '../../../i18n/language.service';
import { Project, ProjectService } from '../../../shared/services/project.service';
import { safeUrl } from '../safe-url';

@Component({
  selector: 'app-project-detail',
  imports: [RouterLink, DatePipe],
  templateUrl: './project-detail.component.html',
})
export class ProjectDetailComponent implements OnInit {
  private readonly service = inject(ProjectService);
  private readonly route = inject(ActivatedRoute);
  private readonly titleService = inject(Title);
  private readonly language = inject(LanguageService);

  readonly loading = signal(true);
  readonly error = signal(false);
  readonly notFound = signal(false);
  readonly project = signal<Project | null>(null);
  readonly github = computed(() => safeUrl(this.project()?.githubUrl));
  readonly demo = computed(() => safeUrl(this.project()?.demoUrl));

  private currentId = '';

  ngOnInit() {
    // Sang project khác trong cùng component thì tải lại
    this.route.paramMap.subscribe(() => this.load());
  }

  async load() {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.currentId = id;
    this.loading.set(true);
    this.error.set(false);
    this.notFound.set(false);
    this.project.set(null);
    try {
      const p = await this.service.getById(id);
      if (id === this.currentId) {
        this.project.set(p);
        this.titleService.setTitle(`${p.title} | Portfolio`);
      }
    } catch (err) {
      if (id !== this.currentId) return;
      if (err instanceof HttpErrorResponse && (err.status === 404 || err.status === 400)) {
        this.notFound.set(true);
        this.titleService.setTitle(this.language.text({ key: 'titles.projectNotFound' }));
      } else {
        this.error.set(true);
      }
    } finally {
      if (id === this.currentId) this.loading.set(false);
    }
  }
}
