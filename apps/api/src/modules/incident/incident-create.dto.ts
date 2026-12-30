export class IncidentCreateDto {
  title!: string;
  description?: string;
  severity?: string;
  priority?: string;
  categoryId!: string;
  status?: string;
}
