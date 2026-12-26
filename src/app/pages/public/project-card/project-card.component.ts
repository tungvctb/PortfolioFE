import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Project } from '../../../shared/services/project.service';
import { safeUrl } from '../safe-url';

@Component({
  selector: 'app-project-card',
  imports: [RouterLink, TranslatePipe],
  templateUrl: './project-card.component.html',
})
export class ProjectCardComponent {
  readonly project = input.required<Project>();
  readonly github = computed(() => safeUrl(this.project().githubUrl));
  readonly demo = computed(() => safeUrl(this.project().demoUrl));
}
