import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsISO8601, IsOptional, IsString, Max, MaxLength, Min,
  ValidateNested,
} from 'class-validator';

export class CitaARecordarBody {
  @IsString() @MaxLength(30) citaId: string;
  @IsString() @MaxLength(30) pacienteId: string;
  @IsInt() @Min(1) tipoIdentificador: number;
  @IsISO8601() inicio: string;
  @IsString() @MaxLength(120) profesional: string;
  @IsString() @MaxLength(120) especialidad: string;
  @IsString() @MaxLength(20) box: string;
  @IsInt() @Min(0) @Max(1000) inasistencias90d: number;
  @IsBoolean() riesgoInasistencia: boolean;
}

export class GenerarRecordatoriosBody {
  @IsString() @MaxLength(20) centroId: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2000)
  @ValidateNested({ each: true })
  @Type(() => CitaARecordarBody)
  citas: CitaARecordarBody[];
}

export class ListarRecordatoriosQuery {
  @IsString() @MaxLength(20) centroId: string;
  @IsISO8601({ strict: true }, { message: 'fecha debe tener formato AAAA-MM-DD' }) fecha: string;

  @IsOptional() @IsIn(['pendiente', 'enviado']) estado?: 'pendiente' | 'enviado';

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200) pageSize?: number;
}

export class EnviarRecordatorioBody {
  /** Quién envía (sin login real). */
  @IsString() @MaxLength(20) usuarioId: string;
}

export interface RecordatorioDto {
  id: number;
  posicion: number;
  citaId: string;
  pacienteId: string;
  inicioCita: string;
  profesional: string;
  especialidad: string;
  box: string;
  inasistencias90d: number;
  riesgoInasistencia: boolean;
  motivo: string;
  estado: 'pendiente' | 'enviado';
  canal: string | null;
  enviadoEn: string | null;
  enviadoPor: string | null;
}
