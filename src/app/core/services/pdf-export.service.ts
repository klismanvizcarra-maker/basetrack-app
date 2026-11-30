import { Injectable } from '@angular/core';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

@Injectable({
  providedIn: 'root'
})
export class PdfExportService {
  private isExporting = false;

  private async renderElementToCanvas(element: HTMLElement): Promise<HTMLCanvasElement> {
    return html2canvas(element, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: 1024
    });
  }

  private addCanvasWithOverflow(
    pdf: jsPDF,
    canvas: HTMLCanvasElement,
    marginX: number,
    startY: number,
    contentWidth: number,
    maxContentHeight: number,
    marginY: number
  ): number {
    const imgData = canvas.toDataURL('image/png', 1.0);
    const renderedHeight = (canvas.height * contentWidth) / canvas.width;

    if (renderedHeight <= maxContentHeight - (startY - marginY)) {
      pdf.addImage(imgData, 'PNG', marginX, startY, contentWidth, renderedHeight, undefined, 'FAST');
      return startY + renderedHeight;
    }

    if (renderedHeight <= maxContentHeight) {
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', marginX, marginY, contentWidth, renderedHeight, undefined, 'FAST');
      return marginY + renderedHeight;
    }

    let heightLeft = renderedHeight;
    let position = startY;
    if (startY > marginY) {
      pdf.addPage();
      position = marginY;
    }

    pdf.addImage(imgData, 'PNG', marginX, position, contentWidth, renderedHeight, undefined, 'FAST');
    heightLeft -= maxContentHeight;

    while (heightLeft > 0) {
      position = marginY - (renderedHeight - heightLeft);
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', marginX, position, contentWidth, renderedHeight, undefined, 'FAST');
      heightLeft -= maxContentHeight;
    }

    const remainder = renderedHeight % maxContentHeight;
    return marginY + (remainder === 0 ? maxContentHeight : remainder);
  }

  /**
   * Exporta un contenedor agrupando por bloques DOM para evitar cortes de tarjetas o textos entre páginas A4.
   */
  async exportBlocksToPdf(elementId: string, blockSelector: string, filename: string, gapMm = 4): Promise<boolean> {
    if (this.isExporting) return false;
    this.isExporting = true;

    try {
      const container = document.getElementById(elementId);
      if (!container) {
        console.error(`Elemento con ID #${elementId} no encontrado en el DOM.`);
        this.isExporting = false;
        return false;
      }

      const blocks = Array.from(container.querySelectorAll<HTMLElement>(blockSelector));
      if (blocks.length === 0) {
        this.isExporting = false;
        return this.exportToPdf(elementId, filename);
      }

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const marginX = 6;
      const marginY = 6;
      const contentWidth = pageWidth - marginX * 2;
      const maxContentHeight = pageHeight - marginY * 2;
      let cursorY = marginY;

      for (const block of blocks) {
        const canvas = await this.renderElementToCanvas(block);
        const renderedHeight = (canvas.height * contentWidth) / canvas.width;
        const forceBreak = block.dataset['pdfBreak'] === 'always';

        if (cursorY > marginY && (forceBreak || cursorY + renderedHeight > pageHeight - marginY)) {
          pdf.addPage();
          cursorY = marginY;
        }

        cursorY = this.addCanvasWithOverflow(
          pdf,
          canvas,
          marginX,
          cursorY,
          contentWidth,
          maxContentHeight,
          marginY
        ) + gapMm;
      }

      pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
      this.isExporting = false;
      return true;
    } catch (error) {
      console.error('Error al generar PDF por bloques:', error);
      this.isExporting = false;
      return false;
    }
  }

  async exportToPdf(elementId: string, filename: string): Promise<boolean> {
    if (this.isExporting) return false;
    this.isExporting = true;

    try {
      const element = document.getElementById(elementId);
      if (!element) {
        console.error(`Elemento con ID #${elementId} no encontrado en el DOM.`);
        this.isExporting = false;
        return false;
      }

      // Renderizar con html2canvas en alta definición (escala 2)
      const canvas = await this.renderElementToCanvas(element);

      const imgData = canvas.toDataURL('image/png', 1.0);

      // Dimensiones A4 en milímetros
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const marginX = 5;
      const marginY = 5;
      const contentWidth = pageWidth - (marginX * 2); // 200 mm
      const maxContentHeight = pageHeight - (marginY * 2); // 287 mm

      // Calcular altura proporcional al ancho completo (200 mm)
      const renderedHeight = (canvas.height * contentWidth) / canvas.width;

      if (renderedHeight <= maxContentHeight) {
        // Encaja en 1 sola hoja A4
        pdf.addImage(imgData, 'PNG', marginX, marginY, contentWidth, renderedHeight, undefined, 'FAST');
      } else {
        // Documento multipágina: paginación nítida a ancho completo sin comprimir tipografía
        let heightLeft = renderedHeight;
        let position = marginY;

        pdf.addImage(imgData, 'PNG', marginX, position, contentWidth, renderedHeight, undefined, 'FAST');
        heightLeft -= maxContentHeight;

        while (heightLeft > 0) {
          position = marginY - (renderedHeight - heightLeft);
          pdf.addPage();
          pdf.addImage(imgData, 'PNG', marginX, position, contentWidth, renderedHeight, undefined, 'FAST');
          heightLeft -= maxContentHeight;
        }
      }

      pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);

      this.isExporting = false;
      return true;
    } catch (error) {
      console.error('Error al generar PDF directo:', error);
      this.isExporting = false;
      return false;
    }
  }
}
