using Marketplace.API.Extensions;
using Marketplace.Application.DTOs.Invoices;
using Marketplace.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Marketplace.API.Controllers;

[ApiController]
[Route("api/invoices")]
public class InvoicesController : ControllerBase
{
    private readonly IEtaInvoiceService _invoiceService;

    public InvoicesController(IEtaInvoiceService invoiceService)
    {
        _invoiceService = invoiceService;
    }

    /// <summary>
    /// Get the official Egyptian ETA tax invoice / receipt for a specific order.
    /// Strictly restricted to order buyer, owning merchant, or admin.
    /// </summary>
    [HttpGet("order/{orderId:int}")]
    [Authorize]
    [ProducesResponseType(typeof(TaxInvoiceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TaxInvoiceDto>> GetInvoiceByOrder(int orderId)
    {
        var userId = User.GetUserId();
        var role = User.IsInRole("Admin") ? "Admin" : (User.IsInRole("Seller") ? "Seller" : "Buyer");
        var invoice = await _invoiceService.GetInvoiceByOrderIdAsync(orderId, userId, role);
        if (invoice == null)
            return NotFound(new { error = $"No tax invoice found for order {orderId}." });

        return Ok(invoice);
    }

    /// <summary>
    /// Get a tax invoice by its ID.
    /// Strictly restricted to order buyer, owning merchant, or admin.
    /// </summary>
    [HttpGet("{id:int}")]
    [Authorize]
    [ProducesResponseType(typeof(TaxInvoiceDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TaxInvoiceDto>> GetInvoiceById(int id)
    {
        var userId = User.GetUserId();
        var role = User.IsInRole("Admin") ? "Admin" : (User.IsInRole("Seller") ? "Seller" : "Buyer");
        var invoice = await _invoiceService.GetInvoiceByIdAsync(id, userId, role);
        if (invoice == null)
            return NotFound(new { error = $"Tax invoice {id} not found." });

        return Ok(invoice);
    }
}
