import { Component, OnInit, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Project, ProjectService } from '../../../shared/services/project.service';
import { ProjectCardComponent } from '../project-card/project-card.component';

@Component({
  selector: 'app-project-list',
  imports: [ProjectCardComponent, TranslatePipe],
  templateUrl: './project-list.component.html',
})
export class ProjectListComponent implements OnInit {
  private readonly service = inject(ProjectService);
  readonly loading = signal(true);
  readonly error = signal(false);
  readonly projects = signal<Project[]>([]);

  ngOnInit() {
    this.load();
  }

  async load() {
    this.loading.set(true);
    this.error.set(false);
    try {
      this.projects.set(await this.service.getPublished());
    } catch {
      this.error.set(true);
    } finally {
      this.loading.set(false);
    }
  }
}
