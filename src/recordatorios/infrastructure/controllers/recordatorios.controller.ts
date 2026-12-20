import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { EnviarRecordatorioBody, GenerarRecordatoriosBody, ListarRecordatoriosQuery } from '../../application/dto/recordatorios.dto';
import { EnviarRecordatorioUseCase } from '../../application/use-cases/enviar-recordatorio.use-case';
import { GenerarRecordatoriosUseCase } from '../../application/use-cases/generar-recordatorios.use-case';
import { ListarRecordatoriosUseCase } from '../../application/use-cases/listar-recordatorios.use-case';

@ApiTags('recordatorios')
@Controller('recordatorios')
export class RecordatoriosController {
  constructor(
    private readonly generar: GenerarRecordatoriosUseCase,
    private readonly listar: ListarRecordatoriosUseCase,
    private readonly enviar: EnviarRecordatorioUseCase,
  ) {}

  @Post('generar')
  @HttpCode(200)
  @ApiOperation({ summary: 'Carga las citas a recordar (idempotente por cita)' })
  generarLote(@Body() body: GenerarRecordatoriosBody) {
    return this.generar.execute(body);
  }

  @Get()
  @ApiOperation({ summary: 'Cola de recordatorios del día, de mayor a menor riesgo de inasistencia' })
  cola(@Query() query: ListarRecordatoriosQuery) {
    return this.listar.execute(query);
  }

  @Post(':id/enviar')
  @HttpCode(200)
  @ApiOperation({ summary: 'Marca el recordatorio como enviado por el canal (simulado)' })
  enviarUno(@Param('id', ParseIntPipe) id: number, @Body() body: EnviarRecordatorioBody) {
    return this.enviar.execute(id, body);
  }
}
